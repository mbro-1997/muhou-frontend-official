const colors = require("../../styles/native-colors");
const detail = require("../../services/planning-detail-page")("checklists");
const ui = require("../../services/planning-page");
const { reasons } = require("../../services/planning");
const { hint } = require("../../services/form-error");
const session = require("../../session/storage");

require("../../session/page")({
  ...detail,
  data: { ...detail.data, swipeId: "", ordering: false },
  checkoutBlock() {
    const { detail, dirty, items } = this.data;
    const { canSubmit, reasonCode, closesAt } = detail.submission;
    // 库存不足是上次保存时的结果，用户可能已在本页减量或移除道具。
    if (!canSubmit && !(dirty && reasonCode === "CHECKLIST_ITEMS_UNAVAILABLE"))
      return this.data.reason || reasons[reasonCode] || "当前清单暂不能下单";
    if (Date.now() >= Date.parse(closesAt)) {
      const reason = reasons.RENTAL_WINDOW_CLOSED;
      this.setData({ reason, "detail.submission.reasonCode": "RENTAL_WINDOW_CLOSED", "detail.submission.canSubmit": false });
      return reason;
    }
    if (detail.actions?.canEdit === false) return "当前清单只读，暂不能下单";
    if (!items.length) return reasons.CHECKLIST_EMPTY;
    if (items.some(row => row.quantity > (row.availability?.maxRentableQuantity ?? 0)))
      return reasons.CHECKLIST_ITEMS_UNAVAILABLE;
    return "";
  },
  async submit() {
    if (this.data.busy || this.data.ordering || !this.data.detail) return;
    const batch = this.data.detail.currentCheckoutBatchId;
    if (batch) return wx.navigateTo({ url: "/pages/payment/index?id=" + batch });
    this.finishQuantities();
    const blocked = this.checkoutBlock();
    if (blocked) return hint(blocked);
    this.setData({ ordering: true });
    try {
      if (!await this.saveChanges(false)) return;
      const blockedAfterSave = this.checkoutBlock();
      if (blockedAfterSave) return hint(blockedAfterSave);
      await new Promise(resolve => wx.navigateTo({
        url: "/pages/checkout/index?id=" + this.data.id,
        fail: () => hint("未能打开下单页面，请重试"),
        complete: resolve,
      }));
    } finally {
      this.setData({ ordering: false });
    }
  },
  revealRow(e) {
    this.setData({ swipeId: e.detail.opened ? e.currentTarget.dataset.id : "" });
  },
  async removeRow(e) {
    const id = e.currentTarget.dataset.id;
    const row = this.data.items.find(item => item.id === id);
    if (!row || id !== this.data.swipeId || this.data.busy || !this.data.detail?.actions.canEdit) return;
    this.setData({ swipeId: "" });
    const owner = session.capture();
    const confirmed = await ui.confirm("移除这件道具？", "保存清单后，「" + row.display.name + "」将从本清单移除。", { confirmText: "移除", confirmColor: colors.dangerInk });
    if (!confirmed || !session.isCurrent(owner) || this.data.busy || !this.data.detail?.actions.canEdit) return;
    const index = this.data.items.findIndex(item => item.id === id);
    if (index >= 0) this.removeItemAt(index);
  },
  onHide() {
    this.setData({ swipeId: "" });
    detail.onHide.call(this);
  },
  onSessionReset() {
    this.setData({ swipeId: "" });
    detail.onSessionReset.call(this);
  },
});
