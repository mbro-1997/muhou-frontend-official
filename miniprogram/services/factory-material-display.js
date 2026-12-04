const factory = require("./factory");

function creditSummary(value) {
  const code = String(value || "");
  return code.length > 6 ? code.slice(0, 4) + "**********" + code.slice(-2) : code;
}
function phoneSummary(value) {
  return String(value || "").replace(/(\d{3})\d{4}(\d{4})$/, "$1****$2");
}
async function previewMaterials(locators) {
  const urls = await Promise.all(locators.filter(Boolean).map(locator =>
    factory.request("factory-materials/view", "POST", locator).then(result => result.url)
  ));
  if (urls.length) wx.previewImage({ current: urls[0], urls });
}
module.exports = { creditSummary, phoneSummary, previewMaterials };
