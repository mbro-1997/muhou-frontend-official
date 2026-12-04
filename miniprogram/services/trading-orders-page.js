const readOrderWindow = require("./read-order-window");
const feed = require('./rental-order-feed');
const api = require('./trading'),
  ui = require('./trading-page');
module.exports = function (factory) {
  const endpoint = factory ? '/api/me/factory-orders' : feed.endpoint;
  const read = factory ? readOrderWindow : feed.read;
  return {
    data: {
      exhausted: false,
      loadedRevision: -1,
      nextCheckAt: 0,
      items: [],
      page: 0,
      total: '0',
      view: 'all',
      keyword: '',
      submittedKeyword: '',
      factory,
      busy: false,
      message: '',
      orderFilters: [{ key: 'view', title: '订单状态', options: factory ? [
        { code: 'all', label: '全部状态' },
        { code: 'factory_pending', label: '待处理' },
        { code: 'pending_accept', label: '待接单' },
        { code: 'accepted', label: '待出库' },
        ...[
          'pending_receipt',
          'renting',
          'overdue',
          'return_in_transit',
          'return_checking',
          'return_closed',
          'completed',
        ].map((code) => ({ code, label: api.labels[code] })),
        { code: 'cancelled', label: '已终止' },
        { code: 'exceptions', label: '异常与争议' },
        { code: 'refund_exception', label: '退款异常' },
      ] : feed.filters }],
    },
    onLoad(q) {
      if (!factory || q.view) {
        // 从「我的」重新进列表时，显式筛选优先于上一次列表的缓存；详情返回不会触发 onLoad。
        require('../navigation/state').forget(this);
        const view = factory || feed.filters.some(option => option.code === q.view) ? q.view : 'all';
        this.setData({ view });
      }
    },
    onShow() {
      ui.show(this);
      if (
        this.data.page &&
        this.data.loadedRevision === api.revision.orders &&
        (!this.data.nextCheckAt || Date.now() < this.data.nextCheckAt)
      )
        return;
      return this.load(null, false, true);
    },
    onHide() {
      ui.hide(this);
    },
    onUnload() {
      ui.hide(this);
    },
    load(e, append = false, restore = false) {
      return ui.run(this, async (current) => {
        this.retryOptions = { append, restore };
        const revision = api.revision.orders;
        if (
          this.data.loadedRevision !== revision ||
          (this.data.nextCheckAt && Date.now() >= this.data.nextCheckAt)
        ) {
          append = false;
          restore = true;
        }
        const target = append
          ? this.data.page + 1
          : restore
          ? Math.max(1, this.data.page)
          : 1;
        const startedAt = Date.now();
        const path = endpoint + '?view=' + this.data.view +
          (this.data.submittedKeyword ? '&keyword=' + encodeURIComponent(this.data.submittedKeyword) : '');
        const result = await read(path, target, append ? this.data.items : null, current);
        if (!result || !current()) return;
        const { items: rows, page: loadedPage, total, exhausted } = result;
        let nextCheckAt = 0;
        if (factory) {
          for (const row of rows) {
            for (const raw of [
              row.nextDeadlineAt,
              row.orderStatus === 'pending_accept' && row.acceptDeadlineAt,
            ]) {
              const time = raw && api.dateMillis(raw);
              if (time > startedAt && (!nextCheckAt || time < nextCheckAt))
                nextCheckAt = time;
            }
          }
        }
        ui.showList(this, rows, append);
        this.setData({
          page: loadedPage,
          total,
          loadedRevision: revision,
          nextCheckAt,
          exhausted,
        });
      });
    },
    retry() {
      const { append, restore } = this.retryOptions || {};
      return this.load(null, !!append, !!restore);
    },
    filter(e) {
      if (this.data.busy) return;
      this.setData({
        view: e.currentTarget?.dataset?.value || e.detail.value,
        page: 0,
        items: [],
        total: '0',
        exhausted: false,
      });
      return this.load();
    },
    clearFilters() {
      if (this.data.busy) return;
      this.setData({ view: 'all', keyword: '' });
      return this.search();
    },
    keyword(e) {
      this.setData({ keyword: e.detail.value });
    },
    search() {
      if (this.data.busy) return;
      this.setData({
        page: 0,
        items: [],
        total: '0',
        exhausted: false,
        submittedKeyword: this.data.keyword.trim(),
      });
      return this.load();
    },
    onPullDownRefresh() {
      return Promise.resolve(this.load(null, false, true)).finally(() =>
        wx.stopPullDownRefresh()
      );
    },
    onReachBottom() {
      if (
        !this.data.exhausted &&
        this.data.items.length < Number(this.data.total)
      )
        return this.load(null, true);
    },
    openFeedCard(e) {
      const { key, action } = e.currentTarget.dataset;
      const row = this.data.items.find(item => item.key === key);
      if (!row || (action && !row.actionLabel)) return;
      if (row.batch || action && row.actions.includes('submit_review')) {
        // 支付回执可能异步抵达，返回时重读之前浏览的分页范围。
        this.setData({ loadedRevision: -1 });
      }
      wx.navigateTo({ url: action ? row.actionUrl : row.detailUrl });
    },
    open(e) {
      wx.navigateTo({
        url:
          (factory ? '/pages/factory/order' : '/pages/orders/detail') +
          '?id=' +
          e.currentTarget.dataset.id,
      });
    },
  };
};
