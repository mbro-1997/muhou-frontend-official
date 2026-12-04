// 业务接口有时用单号作标题。完整号码留给查询、复制和微信业务卡片。
function splitCaption(title) {
  const text = String(title || "").trim();
  const code = text.match(/(?:^|\s)([A-Za-z0-9_-]{16,})$/);
  return {
    name: code ? text.slice(0, code.index).trim() : text,
    tail: code ? code[1].slice(-4) : "",
  };
}
function shortNumber(value) {
  const text = String(value || "");
  return text.length > 12 ? text.slice(0, 4) + "…" + text.slice(-4) : text;
}
module.exports = { splitCaption, shortNumber };
