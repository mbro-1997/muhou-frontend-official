const account = require("../../services/account"),
  session = require("../../session/storage");
const feed = require("../../services/rental-order-feed");
const trading = require("../../services/trading");
require("../../navigation/root")(3, {
  data: {
    loginVisible: false,
    context: null,
    message: "",
    busy: false,
    ready: false,
    orders: feed.shortcuts,
    orderCounts: {},
    quickTools: [
      { label: "优惠权益", hint: "查看可用券" },
      { label: "信用中心", hint: "查看信用分" },
      { label: "我要定制", hint: "按需打样" },
    ],
    tools: [
      { label: "我的方案", icon: "folder" },
      { label: "租赁清单", icon: "list" },
      { label: "我的仲裁", icon: "scale" },
      { label: "平台客服", icon: "chat" },
    ],
    accountTools: [
      { label: "实名认证", hint: "前往认证" },
      { label: "学生认证", hint: "前往认证" },
      { label: "收货地址", hint: "管理地址" },
    ],
  },
  load() {
    return this.resolveRoot();
  },
  async loadOrderCounts(context) {
    if (context?.roleCode !== "demander") {
      this.setData({ orderCounts: {} });
      return;
    }
    const round = this.rootRound;
    try {
      const orderCounts = await trading.get(feed.endpoint + "/counts");
      if (round === this.rootRound) this.setData({ orderCounts });
    } catch (error) {
      if (round === this.rootRound) this.setData({ orderCounts: {}, message: trading.message(error) });
    }
  },
  tool(e) {
    const label = e.currentTarget.dataset.label;
    if (label === "我的方案" || label === "租赁清单") {
      wx.switchTab({
        url:
          label === "我的方案" ? "/pages/plan/index" : "/pages/checklist/index",
      });
      return;
    }
    if (label === "收货地址") {
      if (!session.token()) return this.goAccount();
      wx.navigateTo({ url: "/pages/address/index" });
      return;
    }
    if(label === "平台客服"){wx.navigateTo({url:"/pages/service/index"});return;}
    if(label === "我的仲裁"){wx.navigateTo({url:"/pages/orders/disputes?kind=arbitrations"});return;}
    if(label === "信用中心"){wx.navigateTo({url:"/pages/reviews/credit"});return;}
    if(label === "我要定制"){wx.navigateTo({url:"/pages/custom/index"});return;}
    if(label === "优惠权益"){wx.navigateTo({url:"/pages/coupons/index"});return;}
    const map = { 实名认证: "realname", 学生认证: "student" };
    const d = map[e.currentTarget.dataset.label];
    if (!d) return this.unavailable();
    if (!session.token()) return this.goAccount();
    wx.navigateTo({ url: "/pages/" + d + "/form" });
  },
  openOrders(e) {
    const view = e.currentTarget.dataset.view;
    wx.navigateTo({ url: "/pages/orders/index?view=" + view });
  },
  unavailable() {
    wx.showToast({ title: "此入口暂未开放", icon: "none" });
  },
  closeLogin() {
    this.setData({ loginVisible: false });
  },
  goAccount() {
    if (!require("../../session/storage").token()) {
      this.setData({ loginVisible: true });
      return;
    }
    wx.navigateTo({ url: "/pages/account/index?return=/pages/mine/index" });
  },
  factory() {
    wx.navigateTo({ url: "/pages/factory/index" });
  },
  back() {
    wx.switchTab({ url: "/pages/mine/index" });
  },
  async logout() {
    if (this.data.busy) return;
    this.setData({ busy: true });
    try {
      await account.logout();
    } catch (error) {
      wx.showToast({ title: error.message + " 本地已退出", icon: "none" });
    } finally {
      // 退出会使原页面的会话代次失效，由游客页面重新读取状态。
      if (!session.token()) wx.reLaunch({ url: "/pages/mine/index" });
    }
  },
});
