const { hint } = require("../../services/form-error");
const api = require("../../services/factory"),
  account = require("../../services/account");
require("../../session/page")({
  data: { code: "", codeReady: false, busy: false },
  input(e) {
    const code = e.detail.value;
    const normalized = code.replace(/[\s-]/g, "").toUpperCase();
    this.setData({ code, codeReady: /^[2-9A-HJ-NP-Z]{20}$/.test(normalized) });
  },
  async claim() {
    if (this.data.busy || !this.data.codeReady) return;
    this.setData({ busy: true });
    try {
      await api.request("factory-invitations/claim", "POST", {
        inviteCode: this.data.code,
      });
      await account.context();
      wx.redirectTo({ url: "/pages/factory/form" });
    } catch (e) {
      hint(e.message);
    } finally {
      this.setData({ busy: false });
    }
  },
});
