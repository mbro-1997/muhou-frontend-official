// 浏览器只需要管理端 JSON 响应和这些响应引用的模型。原始契约仍供同步测试使用。
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { Plugin } from "vite";

type Schema = Record<string, unknown>;
type ResponseSpec = { content?: Record<string, { schema?: Schema }> };
type Contract = {
  paths: Record<string, Record<string, { responses?: Record<string, ResponseSpec> }>>;
  components: { schemas: Record<string, Schema> };
};

export function adminResponseContracts(): Plugin {
  const files = new Map<string, string>();
  return {
    name: "admin-response-contracts",
    enforce: "pre",
    resolveId(source, importer) {
      if (!importer?.endsWith("/src/api/http.ts") || !/^\.\/(?:[a-z0-9]+\.)?contract\.json(?:\?responses)?$/.test(source)) return;
      const [file, mode = "index"] = source.split("?");
      const id = "\0admin-contract:" + file.slice(2) + "/" + mode + ".js";
      files.set(id, resolve(dirname(importer), file));
      return id;
    },
    async load(id) {
      const path = files.get(id);
      if (!path) return;
      this.addWatchFile(path);
      const contract: Contract = JSON.parse(await readFile(path, "utf8"));
      const schemas: Record<string, Schema> = {};
      const paths: Contract["paths"] = {};

      function includeReferences(value: unknown) {
        if (!value || typeof value !== "object") return;
        if ("$ref" in value && typeof value.$ref === "string") {
          const name = value.$ref.split("/").pop()!;
          if (!value.$ref.startsWith("#/components/schemas/") || !contract.components.schemas[name])
            throw new Error("无法解析响应契约引用 " + value.$ref);
          if (!(name in schemas)) {
            schemas[name] = contract.components.schemas[name];
            includeReferences(schemas[name]);
          }
        }
        Object.values(value).forEach(includeReferences);
      }

      for (const [path, operations] of Object.entries(contract.paths)) {
        if (!path.startsWith("/api/admin/") && !path.startsWith("/api/public/")) continue;
        paths[path] = {};
        for (const [method, operation] of Object.entries(operations)) {
          if (!operation.responses) continue;
          if (!id.endsWith("/responses.js")) {
            paths[path][method] = {};
            continue;
          }
          const responses: Record<string, ResponseSpec> = {};
          for (const [status, response] of Object.entries(operation.responses)) {
            const schema = response.content?.["application/json"]?.schema;
            if (!schema) continue;
            includeReferences(schema);
            responses[status] = { content: { "application/json": { schema } } };
          }
          paths[path][method] = { responses };
        }
      }
      return "export default " + JSON.stringify({ components: { schemas }, paths });
    },
  };
}
