const ui = require("../../services/trading-page");
require("../../session/page")({
  data: { id: "", factory: null, reference: null, busy: false, message: "" },
  onLoad(q) {
    const id=q.id || q.scene;
    if (!/^[0-9a-f]{32}$/.test(id || "")) { this.setData({message:"店铺入口无效"}); return; }
    const pages = typeof getCurrentPages === "function" ? getCurrentPages() : [];
    const source = pages[pages.length - 2];
    const prop = source?.data?.item;
    const reference = source?.route === "pages/props/product" && source.data.verified && prop?.factory?.id === id
      ? { id: source.data.id, name: prop.propName } : null;
    this.setData({ id, reference });
  },
  onShow() {
    ui.show(this);
    if(this.data.id)return this.refresh();
  },
  onHide() {
    ui.hide(this);
  },
  onUnload() {
    ui.hide(this);
  },
  refresh() {
    if(!this.data.id)return;
    return ui.run(this, async (cur) => {
      const factory = await require("../../services/http").request("/api/public/factories/" + this.data.id, "GET", false, undefined, {}, {anonymous:true});
      if (cur()) this.setData({ factory, monogram: Array.from(factory.name)[0] });
    });
  },
  onAccessLost() {
    this.setData({ factory: null });
  },
  onShareAppMessage() {
    return {title:this.data.factory?.name || "幕间工厂主页",path:"/pages/custom/factory?id="+this.data.id};
  },
  create(e) {
    if (this.data.busy || !this.data.factory) return;
    let url = "/pages/custom/form?factoryId=" + this.data.id;
    const mode = e?.currentTarget.dataset.mode;
    if (mode === "reference" && this.data.reference) url += "&skuId=" + this.data.reference.id;
    if (mode === "template") url += "&mode=template";
    wx.navigateTo({ url });
  },
});
