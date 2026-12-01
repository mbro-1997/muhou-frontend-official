const store = require("../../services/prop-browser-store"),
  session = require("../../session/storage");
Component({
  properties: {
    image: { type: Object, value: null },
    resourceType: { type: String, value: "" },
    resourceId: { type: String, value: "" },
    resourceVersion: { type: String, value: "" },
    skuId: { type: String, value: "" },
    startDate: { type: String, value: "" },
    endDate: { type: String, value: "" },
    fullSize: { type: Boolean, value: false },
    lazy: { type: Boolean, value: true },
    active: { type: null, value: null },
    mode: { type: String, value: "aspectFill" },
  },
  data: { src: "", error: false },
  observers: {
    "image,active,fullSize,skuId,resourceType,resourceId,resourceVersion": function () {
      if (this.readyToLoad) this.sync();
    },
  },
  lifetimes: {
    attached() {
      this.stop = session.subscribe(() => {
        this.round = (this.round || 0) + 1;
        this.imageKey = null;
        this.loading = false;
        this.setData({ src: "", error: false });
      });
    },
    ready() {
      this.readyToLoad = true;
      if (this.data.lazy) {
        this.observer = this.createIntersectionObserver({ nativeMode: true });
        this.observer
          .relativeToViewport({
            top: store.config.imageMargin,
            bottom: store.config.imageMargin,
          })
          .observe(".image-slot", (entry) => {
            if (this.readyToLoad && !this.near && entry.intersectionRatio > 0) {
              this.near = true;
              this.observer.disconnect();
              this.sync();
            }
          });
      }
      this.sync();
    },
    detached() {
      this.readyToLoad = false;
      this.round = (this.round || 0) + 1;
      if (this.observer) this.observer.disconnect();
      if (this.stop) this.stop();
    },
  },
  methods: {
    // 属性刷新不清空已经显示的同对象图片；未进入区域不设置src。
    sync() {
      const key = [
        this.data.skuId,
        this.data.resourceType,
        this.data.resourceId,
        this.data.resourceVersion,
        this.data.image && this.data.image.cacheKey,
        store.images.source(this.data.image, this.data.fullSize),
      ].join(":");
      if (key !== this.imageKey) {
        this.imageKey = key;
        this.retried = false;
        this.loading = false;
        this.round = (this.round || 0) + 1;
        this.setData({ src: "", error: false });
      }
      if (!this.data.image) {
        this.setData({ src: "", error: true });
        return;
      }
      const visible = this.data.active === true || (this.data.lazy ? this.near : this.data.active !== false);
      if (this.data.src || this.loading || !visible)
        return;
      return this.load(false);
    },
    async load(failed) {
      const round = (this.round = (this.round || 0) + 1),
        owner = session.capture();
      this.loading = true;
      try {
        const picture = this.data.image;
        const resource = this.data.resourceType, id = this.data.resourceId;
        if (picture.thumbnailUrl || !resource) {
          const src = store.images.source(picture, this.data.fullSize);
          this.setData({ src, error: !src });
          return;
        }
        // 兼容旧签名快照：仅从原方案、清单、分享或订单续取。
        const planning = require("../../services/planning");
        const resourcePath =
          resource === "share"
            ? "/api/public/scheme-shares/" + id
            : resource === "order"
              ? "/api/me/rental-orders/" + id
              : resource === "factory-order"
                ? "/api/me/factory-orders/" + id
                : resource === "scheme"
              ? "/api/me/schemes/" + id
              : "/api/me/checklists/" + id;
        const image = await store.images.ensure(
          this.data.image,
          this.data.skuId,
          () => planning.get(resourcePath, resource === "share"),
          failed,
          {
            scope: resource + ":" + id + ":" + this.data.resourceVersion,
            extract: resource === "order" || resource === "factory-order"
              ? (result) => result.items.map(item => item.image).filter(Boolean)
              : planning.extract,
            current: () => round === this.round,
          },
        );
        if (
          !this.readyToLoad ||
          round !== this.round ||
          !session.isCurrent(owner)
        )
          return;
        const src = store.images.source(image, this.data.fullSize);
        this.setData({ src: src || "", error: !src });
      } catch (error) {
        if (round === this.round && session.isCurrent(owner)) {
          this.setData({ error: true });
          if (store.denied(error)) {
            this.setData({ src: "" });
            this.triggerEvent("inaccessible", { message: error.message });
          }
        }
      } finally {
        if (round === this.round) this.loading = false;
      }
    },
    async failed() {
      if (this.retried) {
        this.setData({ src: "", error: true });
        return;
      }
      this.retried = true;
      const round = this.round;
      // 移除失败节点，让微信对响应中的图片地址重试一次。
      await new Promise(resolve => this.setData({ src: "" }, resolve));
      if (this.readyToLoad && this.round === round) return this.load(true);
    },
    preview() {
      this.triggerEvent("preview");
    },
  },
});
