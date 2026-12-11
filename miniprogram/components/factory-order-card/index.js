const { displayMinute } = require('../../services/display-time');
const stages = require('../../services/factory-order-stages');
Component({
  properties: { order: Object },
  data: { stageLabel: '', progress: '', notices: [], buttons: [] },
  observers: {
    order(row) {
      if (!row?.id) return;
      this.setData({ stageLabel: stages.stageNames[row.stage], progress: stages.detailNames[row.stageDetail],
        nextDeadline: displayMinute(row.nextDeadlineAt), notices: row.labels.map(code => stages.notices[code]) });
      this.updateActions();
    },
  },
  lifetimes: { detached() { clearTimeout(this.deadlineTimer); } },
  pageLifetimes: { hide() { clearTimeout(this.deadlineTimer); }, show() { this.updateActions(); } },
  methods: {
    updateActions() {
      clearTimeout(this.deadlineTimer);
      const row = this.data.order;
      if (!row?.id) return;
      const now = Date.now(), buttons = stages.visibleActions(row, now);
      this.setData({ buttons });
      if (buttons.some(button => button.code === 'accept' || button.code === 'reject')) {
        this.deadlineTimer = setTimeout(() => this.updateActions(), Math.min(Date.parse(row.acceptDeadlineAt) - now, 2147483647));
      }
    },
    navigate(url) {
      this.triggerEvent('openorder');
      wx.navigateTo({ url });
    },
    open() { this.navigate('/pages/factory/order?id=' + encodeURIComponent(this.data.order.id)); },
    act(e) {
      const button = stages.visibleActions(this.data.order).find(item => item.code === e.currentTarget.dataset.code);
      if (button) this.navigate(button.url);
      else this.updateActions();
    },
  },
});
