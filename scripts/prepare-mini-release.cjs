// Produce a separate local upload project. Never modify the development checkout.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { URL } = require("node:url");
const [stage, address] = process.argv.slice(2);
if (!["trial", "release"].includes(stage) || !address)
  throw Error("用法：node scripts/prepare-mini-release.cjs trial|release https://合法服务域名");
const origin = new URL(address);
if (origin.protocol !== "https:" || origin.origin + "/" !== origin.href)
  throw Error("服务地址须为 HTTPS 源地址");
const source = path.resolve(__dirname, "../miniprogram");
const dest = fs.mkdtempSync(path.join(os.tmpdir(), "mujian-mini-" + stage + "-"));
const omit = new Set([".local", "project.private.config.json", "config/development.js",
  "services/local-debug-accounts.js", "components/local-debug-accounts"]);
fs.cpSync(source, dest, { recursive: true, filter: file => !omit.has(path.relative(source, file)) && path.basename(file) !== ".DS_Store" });
function edit(name, transform) {
  const file = path.join(dest, name);
  fs.writeFileSync(file, transform(fs.readFileSync(file, "utf8")));
}
edit("pages/mine/index.wxml", text => text.replace(/<local-debug-accounts\b[^>]*\/>\s*/g, ""));
edit("pages/mine/index.json", text => {
  const page = JSON.parse(text);
  delete page.usingComponents["local-debug-accounts"];
  return JSON.stringify(page, null, 2) + "\n";
});
edit("config/environment.js", () =>
  'const version = wx.getAccountInfoSync().miniProgram.envVersion;\n' +
  'module.exports = { development: false, baseUrl: version === ' + JSON.stringify(stage) +
  ' ? ' + JSON.stringify(origin.origin) + ' : "" };\n');
edit("project.config.json", text => {
  const project = JSON.parse(text);
  project.setting.urlCheck = true;
  project.setting.uploadWithSourceMap = false;
  return JSON.stringify(project, null, 2) + "\n";
});
console.log(dest);
