const activity = require("./session/activity");
App({
  globalData: { context: null },
  onShow() {
    require("./session/storage").syncFromStorage();
    activity.show();
  },
  onHide() {
    activity.hide();
  },
});
