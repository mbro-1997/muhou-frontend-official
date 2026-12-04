const { ValidationError, hint } = require("../../services/form-error");
const successToast = require("../../services/success-toast");
const api = require("../../services/planning"),
  ui = require("../../services/planning-page");
require("../../session/page")({
  data: { name: "", description: "", busy: false, message: "", limit: false },
  async onLoad(q) {
    this.skuId = q.skuId || "";
    if (this.skuId) {
      this.getOpenerEventChannel?.()?.on?.("propPreview", (prop) => {
        if (prop && prop.id === this.skuId) this.setData({ preview: prop });
      });
    }
    return this.loadLimit();
  },
  async loadLimit() {
    this.setData({ contextReady: false, message: "", pendingCreate: api.pending.has("create-scheme") });
    try {
      const context = await api.get("/api/me/planning-context");
      const limit = context.editingSchemeCount >= 10;
      this.setData({ contextReady: true, limit });
      if (limit) hint(api.reasons.SCHEME_LIMIT_REACHED);
    } catch (error) {
      this.setData({ message: error.message });
    }
  },
  input(e) {
    if (this.data.busy) return;
    const field = e.currentTarget.dataset.field;
    this.setData({ [field]: e.detail.value, ...(field === "name" ? { hasName: !!e.detail.value.trim() } : {}) });
    ui.dirty(this);
  },
  async save() {
    if (!this.data.contextReady || this.data.pendingCreate) return;
    if (this.data.limit) return hint(api.reasons.SCHEME_LIMIT_REACHED);
    await ui.run(this, async () => {
      if (!this.data.name.trim()) throw new ValidationError("请填写方案名称");
      const receipt = await api.command("create-scheme", "/api/me/schemes", {
        name: this.data.name.trim(),
        description: this.data.description.trim() || null,
      });
      this.created(receipt.resourceId);
    });
    this.setData({ pendingCreate: api.pending.has("create-scheme") });
  },
  recover() {
    return ui.run(this, async () => {
      const receipt = await api.recover("create-scheme");
      if (!receipt) throw new Error("没有待确认的创建操作");
      this.created(receipt.resourceId);
    });
  },
  created(id) {
    ui.dirty(this, false);
    const success = () => successToast("创建成功");
    if (this.skuId) {
      this.getOpenerEventChannel?.()?.emit("schemeCreated", { id });
      wx.navigateBack({ success });
    } else {
      const previous = typeof getCurrentPages === "function" ? getCurrentPages().slice(-2)[0] : null;
      if (previous?.route === "pages/plan/index" && previous.data.filter === "archived")
        previous.setData({ filter: "all", page: 0, statusOpen: false });
      wx.switchTab({ url: "/pages/plan/index", success });
    }
  },
  back() {
    this.navigationBack();
  },
});
