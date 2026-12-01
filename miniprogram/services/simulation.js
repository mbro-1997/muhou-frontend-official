const env = require("../config/environment");
const session = require("../session/storage");

function call(path, method = "GET", data, headers = {}) {
  return new Promise((resolve, reject) => wx.request({
    url: env.baseUrl + path, method, data, header: headers, timeout: 12000,
    success(response) {
      if (response.statusCode === 200 && response.data?.code === "OK") resolve(response.data.data);
      else reject(new Error(response.statusCode === 403 ? "当前账号无权执行这项测试操作" : response.data?.message || "测试服务暂不可用"));
    },
    fail: () => reject(new Error("无法连接测试服务")),
  }));
}
async function enabled() {
  if (!env.development) return false;
  try { return (await call("/api/public/simulation/mode")).mode === "test"; }
  catch { return false; }
}
async function ownerAction(name, data) {
  if (!env.development) throw new Error("测试渠道不可用");
  const owner = session.capture();
  const result = await call("/api/me/simulation/" + name, "POST", data, { Authorization: "Bearer " + session.token() });
  session.assertCurrent(owner);
  if (!result?.accepted) throw new Error("渠道尚未受理");
}
module.exports = { call, enabled, ownerAction };
