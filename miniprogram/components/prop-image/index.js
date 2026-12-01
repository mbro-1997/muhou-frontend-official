const api = require("../../services/props");
const session = require("../../session/storage");

// 版本确定的资料和审核快照可跨组件复用，未版本化的当前照片只在本组件复用。
const views = new Map();
session.subscribe(() => views.clear());

function signedView(entry, locator) {
  if (api.signedImageValid(entry.image)) return Promise.resolve(entry.image);
  if (!entry.pending) {
    entry.pending = api.request("me/prop-materials/view", "POST", locator)
      .then(image => {
        if (!api.signedImageValid(image)) throw Error("图片链接已失效，请重试");
        entry.image = image;
        return image;
      }).finally(() => { entry.pending = null; });
  }
  return entry.pending;
}

Component({
  properties: {
    locator: Object,
    localPath: String,
    revision: Number,
    fallback: { type: String, value: "查看图片" },
    mode: { type: String, value: "aspectFill" },
  },
  data: { source: "", loading: false, error: "" },
  observers: {
    "locator,localPath,revision": function () {
      if (this.attachedToPage) this.load();
    },
  },
  lifetimes: {
    attached() {
      this.attachedToPage = true;
      this.unsubscribe = session.subscribe(() => {
        this.entry = null;
        this.setData({ source: "", loading: false, error: "" });
      });
      this.load();
    },
    detached() { this.attachedToPage = false; this.unsubscribe?.(); },
  },
  methods: {
    async load() {
      const { locator, localPath, revision } = this.data;
      const owner = session.capture();
      const key = JSON.stringify([owner.generation, revision, localPath, locator?.sourceType,
        locator?.sourceId, locator?.section, locator?.index]);
      if (key !== this.entry?.key) {
        const shared = revision > 0 || locator?.sourceType === "sku_audit";
        this.entry = (shared && views.get(key)) || { key };
        if (shared && !localPath && locator) {
          views.set(key, this.entry);
          if (views.size > 64) views.delete(views.keys().next().value);
        }
        this.setData({ source: localPath || "", error: "", loading: false });
      }
      if (localPath || !locator) return localPath;
      const entry = this.entry;
      const current = () => this.attachedToPage && this.entry === entry && session.isCurrent(owner);
      if (!api.signedImageValid(entry.image)) this.setData({ loading: true, error: "" });
      try {
        const image = await signedView(entry, locator);
        if (!current()) return;
        this.setData({ source: image.url, loading: false, error: "" });
        return image.url;
      } catch (error) {
        if (current()) this.setData({ source: "", loading: false, error: error.message || "图片加载失败" });
      }
    },
    async preview() {
      const owner = session.capture();
      const source = await this.load();
      if (source && this.attachedToPage && session.isCurrent(owner) && this.data.source === source)
        wx.previewImage({ current: source, urls: [source] });
    },
    failed(event) {
      if (!this.data.source || event.currentTarget.dataset.source !== this.data.source) return;
      this.setData({ source: "", error: "图片加载失败" });
      if (this.entry?.image && !api.signedImageValid(this.entry.image)) this.load();
    },
    retry() { this.load(); },
  },
});
