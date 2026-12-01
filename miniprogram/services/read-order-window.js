const readWindow = require("./read-list-window");
const uniqueRows = require("./unique-rows");
const api = require("./trading");

module.exports = async function readOrderWindow(path, last, previous, current) {
  const result = await readWindow(previous ? last : 1, last,
    page => api.get(path + "&page=" + page), current);
  if (!result || !current()) return null;
  const added = previous ? uniqueRows(result.items, previous) : result.items;
  const items = (previous || []).concat(added.map(row => api.order(row)));
  return { ...result, items, exhausted: !added.length || items.length >= Number(result.total) || result.exhausted };
};
