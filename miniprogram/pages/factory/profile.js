const { creditSummary, phoneSummary, previewMaterials } = require("../../services/factory-material-display");
const { hint } = require("../../services/form-error");
const api = require("../../services/factory");
require("../../session/page")({
  data: { profile: null, fields: null, message: "", busy: false, casesOpen: false, creditSummary: "", categorySummary: "", caseSummary: "" },
  onShow() {
    return this.load();
  },
  async load() {
    this.setData({ busy: true });
    try {
      const p = await api.request("factory-profile");
      const f = p.materials;
      this.setData({
        profile:p, fields:f, message:"",
        initial:Array.from(f.factoryName || "厂")[0],
        creditSummary:creditSummary(f.unifiedSocialCreditCode),
        phoneText:phoneSummary(f.contactPhone),
        categorySummary:(f.specialtyCategoryNames || []).join("、") || "未填写",
        caseSummary:(f.cases || []).map(c => c.title || c.description || "图片案例").join("、") || "未填写",
      });
    } catch (e) {
      this.setData({ message: e.message });
    } finally {
      this.setData({ busy: false });
    }
  },
  async promotion() {
    if(this.data.loadingCode)return;
    this.setData({loadingCode:true,message:""});
    const session=require("../../session/storage"), owner=session.capture();
    try {
      const code=await api.request("factory-wechat-account/store-code","POST");
      if(session.isCurrent(owner))wx.previewImage({current:code.imageUrl, urls:[code.imageUrl]});
    } catch(error) {
      hint(error.reason==="QR_GENERATION_UNAVAILABLE" ? "正式店铺码暂时无法生成，请稍后重试。" : error.message);
    } finally {this.setData({loadingCode:false});}
  },
  toggleCases() { this.setData({casesOpen:!this.data.casesOpen}); },
  photos() {
    return previewMaterials(this.data.fields?.factoryPhotos || []).catch(error => hint(error.message));
  },
  edit() {
    if(!this.data.profile||!this.data.profile.canEdit)return;
    wx.navigateTo({ url: "/pages/factory/form?mode=change" });
  },
  status() {
    wx.navigateTo({ url: "/pages/factory/status?mode=change" });
  },
  phone() {
    wx.navigateTo({ url: "/pages/factory/phone" });
  },
  preview(e) {
    return previewMaterials([e.currentTarget.dataset.locator]).catch(error => hint(error.message));
  },
});
