declare module "*.json?responses" {
  const contract: {
    paths: Record<string, Record<string, { responses: Record<string, { content?: { "application/json"?: { schema: object } } }> }>>;
    components: object;
  };
  export default contract;
}
