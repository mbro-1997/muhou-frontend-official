const { scannedCode } = require('../navigation/prop-scan');
const evidencePhotos = require('./evidence-photos');
const { hint, ValidationError } = require("./form-error");
const api = require('./trading');
const ui = require('./trading-page');
const { displayMinute, displaySecond } = require('./display-time');
const materials = require('./verification');
const session = require('../session/storage');

const titles = {
  outbound: '出库留证',
  receipt: '收货核验',
  shipment: '归还道具',
  returnCheck: '归还核验',
  complete: '核验结果',
  history: '履约记录',
};
const stages = Object.entries(titles).map(([code, label]) => ({ code, label }));
const nodes = {
  outbound: 'outbound',
  receipt: 'receipt_check',
  shipment: 'return_sent',
  returnCheck: 'return_check',
};
const labels = {
  pending: '待核对',
  problem_reported: '问题处理中',
  completed: '已出库',
  not_dispatched: '尚未出库',
  cancelled: '已取消',
  confirmed: '已确认收货',
  auto_confirmed: '到期已收货',
  not_started: '尚未开始',
  draft: '已暂存',
  sent: '已发出',
  warning: '核验已预警',
  no_issue: '工厂确认无异常',
  admin_closed: '平台已关闭核验',
  auto_closed: '到期已关闭核验',
  claim_submitted: '已提出索赔',
  refunded: '已退回',
  refunding: '原路退款中',
  paid: '已支付',
  held: '已收取',
  settled: '已结清',
  self_pickup: '用户自提',
  factory_delivery: '工厂配送',
  factory_assisted_call: '工厂代叫',
  user_return: '用户送回',
  factory_pickup: '工厂取回',
};
const outcomes = { intact: '核验完好', repair: '送修', lost: '丢失', scrap: '报废' };
const stockStates = { recorded: '已登记，待执行', repair_pending: '维修中，仍占用', applied: '已处理', replaced: '已续办' };
const blank = (v) => (v || '').trim() || null;
function initialView(f) {
  if (f.returnCheck.closedAt) return 'complete';
  if (f.returnCheck.id || f.shipment.status === 'sent') return 'returnCheck';
  if (f.receipt.confirmedAt) return 'shipment';
  return f.outbound.outboundAt ? 'receipt' : 'outbound';
}
function formFor(view, root, selectedMethod) {
  const at = displayMinute(root.sentAt || root.expectedArrivalAt);
  return {
    handoverMethod: view === 'shipment' && root.method === 'user_return'
      ? selectedMethod || (root.trackingNo || root.carrierName ? 'carrier' : 'self_delivery')
      : '',
    disputed: false,
    remark: root.remark || '',
    trackingNo: root.trackingNo || '',
    carrierName: root.carrierName || '',
    date: at.slice(0, 10),
    time: at.slice(11, 16),
  };
}
function handoverTime(date, minute, original) {
  if (!date || !minute) return null;
  // 只改备注时保留旧记录真实的交接时刻；新选择的时间精确到分钟。
  if (original && displayMinute(original) === date + ' ' + minute) return original;
  return date + 'T' + minute + ':00.000+08:00';
}
function queryPage(path, page) {
  return (
    path + (path.includes('?') ? '&' : '?') + 'page=' + page + '&pageSize=12'
  );
}
function stageModel(context, order, view, factory) {
  const root = context[view] || context.returnCheck;
  const actions = context[view]
    ? Object.fromEntries(root.availableActions.map((key) => [key, true]))
    : {};
  const mode =
    view === 'outbound' || view === 'receipt'
      ? context.outbound.serviceMode
      : context.shipment.method;
  const items = (
    view === 'returnCheck' ? context.returnCheck : context.outbound
  ).items.map((row) => {
    const snapshot = order.items.find((i) => i.skuId === row.skuId);
    return {
      ...row,
      requirement: snapshot?.transportRequirement || '',
    };
  });
  const canPhoto = {
    outbound: factory && (actions.save || actions.append_evidence),
    receipt:
      !factory &&
      (actions.confirm ||
        (context.disputeProtectionReady && root.confirmedAt && !root.paused)),
    shipment:
      actions.save ||
      actions.start_pickup ||
      (context.disputeProtectionReady &&
        root.status === 'sent' &&
        factory === (root.method === 'factory_pickup')),
    returnCheck:
      factory &&
      root.id &&
      (actions.scan ||
        (context.disputeProtectionReady &&
          root.closedAt &&
          !root.claimCreated)),
  };
  return {
    view,
    root,
    actions,
    modeText: labels[mode],
    pickup: mode === 'factory_pickup',
    canPhoto: !!canPhoto[view],
    canRemove: !!(
      canPhoto[view] &&
      (view === 'outbound' || view === 'shipment') &&
      !root.outboundAt &&
      root.status !== 'sent'
    ),
    statusText: labels[root.status] || '待核实',
    depositText: labels[context.returnCheck.depositStatus] || '待核实',
    progress: items.reduce((sum, i) => sum + i.checkedQuantity, 0),
    expected: items.reduce((sum, i) => sum + i.expectedQuantity, 0),
    canScan: !!(actions.scan || actions.set_quantity) && items.length > 0,
    hasRequirements: items.some(item => item.requirement),
    items,
  };
}
function countdown(deadline, now) {
  const minutes = Math.ceil((Date.parse(deadline) - now) / 60000);
  if (!Number.isFinite(minutes)) return '';
  if (minutes <= 0) return '已到截止时间，请刷新进度';
  return (
    '剩余 ' + Math.floor(minutes / 60) + ' 小时 ' + (minutes % 60) + ' 分钟'
  );
}
function nativeCall(method, options) {
  return new Promise((resolve, reject) =>
    wx[method]({
      ...options,
      success: resolve,
      fail: (e) =>
        /cancel/i.test(e.errMsg || '')
          ? resolve(null)
          : reject(new Error('调用微信设备能力失败，请检查授权后重试')),
    }),
  );
}
async function readScan(result, distinguishLabels) {
  let code;
  try { code = scannedCode(result); }
  catch { return { scanError: '未识别到有效道具码' }; }
  if (!distinguishLabels) return { code };
  try {
    const qr = await api.post('/api/me/prop-qr/resolve', { qrCode: code }, { readOnly: true });
    if (qr.status === 'revoked') return { scanError: '标签已失效或不属于当前工厂' };
    return { code, qr };
  } catch (error) {
    if (error.status === 404 || error.reason === 'QR_REVOKED')
      return { scanError: '标签已失效或不属于当前工厂' };
    throw error;
  }
}
function cancelDevice(page) {
  const operation = page.nativeOpen;
  page.nativeOpen = null;
  if (operation?.resume) operation.resume();
}
module.exports = function fulfillmentPage(factory) {
  return {
    data: {
      id: '',
      view: '',
      returnItems: false,
      factory,
      stages,
      feeExpanded: false,
      photoFilters: [{"key": "photoKind", "title": "照片类型", "options": [{"code": "outbound", "label": "出库照片"}, {"code": "handover", "label": "交接照片"}]}],
      detail: null,
      context: null,
      root: {},
      actions: {},
      form: {},
      photoKind: 'outbound',
      photoSlots: [],
      items: [],
      photos: [],
      records: [],
      message: '',
      busy: false,
      issueOpen: false, issueSummary: '', issueEffect: '', issueRows: [], issuePhotos: [],
      issueTypes: [
        { code: 'not_as_described', label: '与描述不符' }, { code: 'quantity_mismatch', label: '数量不符' },
        { code: 'damaged', label: '破损' }, { code: 'hidden_defect', label: '隐蔽故障' }, { code: 'other', label: '其他' }
      ],
      claimStock: [], stockForm: null, stockChoices: [],
      quantityDialog: null,
      scanError: '',
      pending: false,
    },
    feeModel(fee) {
      if (!fee) return null;
      const feeLabels = { awaiting_handover: '待核实交接', pending_review: '待平台核定', effective: '已核定' };
      const methods = { carrier: '实际交运', self_delivery: '实际开始自送', factory_pickup: '工厂实际接走' };
      const amount = fen => fen == null ? '待核定' : '¥' + api.money(fen).replace(/\.00$/, '');
      const fields = [
        ['rentFen', fee.status === 'effective' ? '逾期租金' : '预估租金'],
        ['capFen', '责任扣款上限'], ['liabilityFen', '核定责任扣款'],
        ['rentOffsetFen', '租金 · 押金抵扣'], ['rentDueFen', '租金 · 应补'], ['rentPaidFen', '租金 · 已补'],
        ['liabilityOffsetFen', '责任扣款 · 押金抵扣'], ['liabilityDueFen', '责任扣款 · 应补'],
        ['liabilityPaidFen', '责任扣款 · 已补'], ['availableDepositFen', '可用押金'],
      ];
      return {
        ...fee, label: feeLabels[fee.status] || '待核定', method: methods[fee.handoverMethod] || '实际交接',
        at: displaySecond(fee.handoverAt) || '待核实',
        liability: amount(fee.liabilityFen),
        excludedSeconds: Math.ceil(fee.excludedMs / 1000),
        elapsed: fee.elapsedMs == null ? '待核实' : fee.elapsedMs > 0 ? '逾期 ' + Math.ceil(fee.elapsedMs / 1000) + ' 秒' : '按时归还',
        breakdown: fields.map(([field, label]) => ({ label, value: amount(fee[field]) })),
      };
    },
    toggleFeeDetails() { this.setData({ feeExpanded: !this.data.feeExpanded }); },
    recordPickup() {
      return ui.act(this,async current=>{
        const {form,fee}=this.data;
        const at=handoverTime(form.actualDate,form.actualTime);
        if(!this.data.canRecordPickup || !at || !blank(form.actualBasis))
          throw new ValidationError('请填实际接走的北京时间和交接依据');
        if(!await ui.confirm('已从买家处接走？','请核对实际接走时间及依据。'))return;
        await this.mutate('/return-shipment/handover',{expectedVersion:fee.version,
          handoverAt:at, basis:form.actualBasis.trim(),disputed:!!form.disputed},'已登记实际接走',current);
      });
    },
    createClaim(){wx.navigateTo({url:'/pages/factory/disputes?create=1&orderId='+this.data.id});},
    onLoad(q) {
      this.rootPath =
        '/api/me/' + (factory ? 'factory-orders/' : 'rental-orders/') + q.id;
      this.slot = 'fulfillment:' + (factory ? 'factory:' : 'buyer:') + q.id;
      this.openReportOnLoad = !factory && q.report === '1';
      const returnItems = q.view === 'returnItems';
      this.setData({ id: q.id, returnItems, view: returnItems ? 'returnCheck' : titles[q.view] ? q.view : '' });
    },
    onShow() {
      ui.show(this);
      if (!this.nativeOpen) return this.load();
      this.setData({ busy: true });
      if (this.nativeOpen.resume) this.nativeOpen.resume();
    },
    onHide() {
      ui.hide(this);
      clearInterval(this.countdownTimer);
      if (!this.nativeOpen) this.setData({ photos: [] });
    },
    onUnload() {
      this.unloaded = true;
      cancelDevice(this);
      this.onHide();
    },
    onSessionReset() {
      clearInterval(this.countdownTimer);
      cancelDevice(this);
      this.dirty = false;
      this.selectedHandoverMethod = null;
    },
    async read(current) {
      const [context, order] = await Promise.all([
        api.get(this.rootPath + '/fulfillment'),
        api.get(this.rootPath).catch((error) => {
          if (error.reason === 'TRADE_DATA_INCONSISTENT') return null;
          throw error;
        }),
      ]);
      if (!current()) return;
      const view = this.data.view || initialView(context);
      if (!order) {
        this.setData({
          detail: null,
          actions: {},
          message: view === 'shipment' && context.shipment.method === 'factory_pickup'
            ? '订单信息不完整，无法核实下单时的取回地址，请联系平台。'
            : '订单信息不完整，请联系平台核实。',
        });
        return;
      }
      const model = stageModel(context, order, view, factory);
      let claimStock = [];
      if (factory && view === 'returnCheck' && !this.data.returnItems) {
        const ids = order.disputes?.claimIds || [];
        claimStock = await Promise.all(ids.map(async id => {
          const result = await api.get(this.rootPath + '/return-check/claim-stock?claimId=' + encodeURIComponent(id));
          return { ...result, records: result.records.map(r => ({ ...r, label: outcomes[r.outcome], statusText: stockStates[r.status] })) };
        }));
        if (!current()) return;
      }
      const form = this.dirty ? this.data.form : formFor(view, model.root, this.selectedHandoverMethod);
      const dates = {};
      for (const key of [
        'startAt',
        'deadlineAt',
        'confirmedAt',
        'sentAt',
        'expectedArrivalAt',
        'expectedCheckStartAt',
        'warningAt',
        'autoCloseAt',
        'closedAt',
        'outboundAt',
      ])
        dates[key] = displaySecond(model.root[key]);
      const fee = this.feeModel(order.disputes?.overdueFee);
      this.setData({
        fee,
        feeExpanded: fee && this.data.fee && fee.version === this.data.fee.version
          ? this.data.feeExpanded : !!(fee && (fee.days > 0 || fee.liabilityFen > 0)),
        canRecordPickup: context.shipment.availableActions.includes('confirm_pickup_handover'),
        ...model, claimStock, stockForm: null,
        quantityDialog: this.data.quantityDialog?.version === model.root.version && model.actions.set_quantity
          ? this.data.quantityDialog : null,
        canReport: !factory && order.availableActions.includes('report_issue') && !context.shipment.sentAt && !context.returnCheck.id &&
          ((view === 'receipt' && ['accepted','fulfilling'].includes(order.orderStatus) && !context.receipt.confirmedAt) ||
           (view === 'shipment' && context.receipt.confirmedAt && order.orderStatus === 'fulfilling')),
        context,
        detail: order,
        shortOrderNo: String(order.orderNo || order.id || this.data.id).slice(-4),
        pickupPhone: model.pickup && !factory
          ? (order.receiver?.phone || '').replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2')
          : '',
        dates,
        shipmentTime: displaySecond(context.shipment.sentAt),
        pickupFreight: model.pickup && order.return && order.amounts ? {
          prepaid: api.money(order.return.prepaidFen), pool: api.money(order.amounts.freightFen),
        } : null,
        form,
        pending: api.pending.has(this.slot),
        photos: [],
        records: [],
        photoPage: 0,
        recordPage: 0,
        morePhotos: false,
        moreRecords: false,
      });
      wx.setNavigationBarTitle({
        title: this.data.returnItems ? '归还道具核对' : this.data.issueOpen && this.data.canReport ? (view === 'receipt' ? '上报收货问题' : '上报使用中异常') : view === 'shipment' && model.pickup ? '工厂取回' : titles[view],
      });
      if (this.openReportOnLoad) {
        this.openReportOnLoad = false;
        this.openIssue();
      }
      clearInterval(this.countdownTimer);
      const clientStart = Date.now(),
        serverStart = Date.parse(context.serverTime);
      const tick = () =>
        this.setData({
          remaining: countdown(
            model.root.deadlineAt,
            serverStart + Date.now() - clientStart,
          ),
        });
      tick();
      if (
        view === 'receipt' &&
        !model.root.confirmedAt &&
        model.root.deadlineAt
      )
        this.countdownTimer = setInterval(tick, 30000);
      if (!this.data.returnItems && nodes[view]) await this.readPhotos(current, 1);
      if (
        current() &&
        (view === 'history' ||
          (factory &&
            (view === 'outbound' || this.data.returnItems) &&
            model.root.id))
      )
        await this.readRecords(current, 1);
    },
    load() {
      return ui.run(this, (current) => this.read(current));
    },
    openStock(e) {
      const data = e.currentTarget.dataset;
      const state = this.data.claimStock[data.claim];
      const prior = data.record == null ? null : state.records[data.record];
      const line = prior ? state.lines.find(l => l.reservationId === prior.reservationId) : state.lines[data.line];
      if (!line || !state.canRecord) return;
      const choices = Object.entries(outcomes).filter(([code]) => !prior || code !== 'repair').map(([code,label]) => ({code,label}));
      this.setData({stockChoices: choices, stockForm: {claimId: state.claimId, expectedVersion:state.version, reservationId:line.reservationId,
        itemId:line.itemId, name:line.name, snId:line.snId, snCode:line.snCode, replacesId:prior?.id || null,
        quantity: prior ? prior.quantity : line.snId ? 1 : '', max: prior ? prior.quantity : line.unrecordedQuantity, choice:null, remark:''}});
    },
    editStock(e) { this.setData({['stockForm.' + e.currentTarget.dataset.field]: e.detail.value}); },
    cancelStock() { this.setData({stockForm:null}); },
    submitStock() {
      return ui.act(this, async current => {
        const f=this.data.stockForm, quantity=Number(f.quantity);
        if (f.choice == null || !f.remark.trim() || !Number.isInteger(quantity) || quantity<1 || quantity>f.max)
          throw new ValidationError('请选择实际处置，填写数量和核验说明');
        const selected=this.data.stockChoices[f.choice];
        if (!await ui.confirm('登记实物结果？', f.name+' · '+quantity+' 件 · '+selected.label)) return;
        await this.mutate('/return-check/claim-stock', {claimId:f.claimId,expectedVersion:f.expectedVersion,reservationId:f.reservationId,
          itemId:f.itemId,snId:f.snId,replacesId:f.replacesId,quantity,outcome:selected.code,remark:f.remark.trim()},
          '实物结果已登记',current);
      });
    },
    changeStage(e) {
      const view = e.currentTarget?.dataset?.view || e.detail.value;
      const openItems = factory && view === 'returnItems';
      const selected = this.data.returnItems ? 'returnItems' : this.data.view;
      if ((!titles[view] && !openItems) || this.data.busy || selected === view)
        return;
      const url =
        '/pages/' +
        (factory ? 'factory' : 'orders') +
        '/fulfillment?id=' +
        this.data.id +
        '&view=' + view;
      wx.redirectTo({ url });
    },
    backToReturnCheck() {
      const previous = getCurrentPages().slice(-2)[0];
      if (previous && previous !== this && previous.data.id === this.data.id &&
          previous.data.view === 'returnCheck' && !previous.data.returnItems) {
        wx.navigateBack();
      } else {
        wx.redirectTo({ url: '/pages/' + (factory ? 'factory' : 'orders') +
          '/fulfillment?id=' + this.data.id + '&view=returnCheck' });
      }
    },
    edit(e) {
      this.dirty = true;
      if (e.currentTarget.dataset.field === 'handoverMethod') this.selectedHandoverMethod = e.detail.value;
      this.setData({
        ['form.' + e.currentTarget.dataset.field]: e.detail.value,
      });
    },
    photoKind(e) {
      const kind = e.detail.value;
      if (
        !['outbound', 'handover'].includes(kind) ||
        this.data.view !== 'outbound' ||
        this.data.busy
      )
        return;
      this.setData({ photoKind: kind, photos: [], photoSlots: [] });
      return ui.act(this, (current) => this.readPhotos(current, 1));
    },
    async readPhotos(current, page) {
      const node =
        this.data.view === 'outbound'
          ? this.data.photoKind
          : nodes[this.data.view];
      const data = await api.get(
        queryPage(this.rootPath + '/evidence?node=' + node, page),
      );
      if (!current()) return;
      const photos = await evidencePhotos(this.rootPath, data.items);
      if (!current()) return;
      const hints = {
        outbound: ['整体照', '重点照', '装车照'],
        return_sent: ['包装', '装车', '交接'],
        receipt_check: ['包装', '道具', '细节'],
      };
      const list = (page === 1 ? [] : this.data.photos).concat(photos);
      this.setData({
        photos: list,
        photoSlots: (hints[node] || []).slice(list.length),
        photoPage: page,
        morePhotos: page * 12 < Number(data.total),
      });
    },
    morePhotos() {
      return ui.act(this, (current) =>
        this.readPhotos(current, this.data.photoPage + 1),
      );
    },
    async readRecords(current, page) {
      const view = this.data.view;
      const path =
        view === 'history'
          ? '/fulfillment/events'
          : (view === 'outbound' ? '/outbound' : '/return-check') + '/scans';
      const data = await api.get(queryPage(this.rootPath + path, page));
      const rows = data.items.map((v) => ({
        id: v.id,
        label: v.snCode ? 'SN …' + v.snCode.slice(-4) : v.summary,
        time: displaySecond(v.time || v.scannedAt),
      }));
      if (current())
        this.setData({
          records: (page === 1 ? [] : this.data.records).concat(rows),
          recordPage: page,
          moreRecords: page * 12 < Number(data.total),
        });
    },
    moreRecords() {
      return ui.act(this, (current) =>
        this.readRecords(current, this.data.recordPage + 1),
      );
    },
    preview(e) {
      return ui.act(this, async (current) => {
        const { url } = await api.post(
          this.rootPath + '/evidence/' + e.currentTarget.dataset.id + '/view',
        );
        if (current()) wx.previewImage({ urls: [url], current: url });
      });
    },
    async mutate(path, body, feedback, current, clearForm = false) {
      try {
        const result = await api.command(this.slot, this.rootPath + path, body);
        if (!current()) return;
        if (clearForm) this.dirty = false;
        hint(result.duplicate ? '此件已核对，数量未重复增加' : feedback);
        await this.read(current);
      } catch (error) {
        if (current()) {
          this.setData({ pending: api.pending.has(this.slot) });
          if (
            [
              'VERSION_CONFLICT',
              'FULFILLMENT_STATE_CHANGED',
              'RETURN_ALREADY_CLOSED',
              'RETURN_CLAIM_EXISTS', 'CLAIM_STATE_CHANGED',
              'FULFILLMENT_PAUSED',
            ].includes(error.reason)
          )
            await this.read(current);
        }
        throw error;
      }
    },
    write(path, fields, message, clearForm) {
      const body = { expectedVersion: this.data.root.version, ...fields };
      return ui.act(this, (current) =>
        this.mutate(path, body, message, current, clearForm),
      );
    },
    editCheckedQuantity(e) {
      this.setData({ 'quantityDialog.value': e.detail.value });
    },
    stepCheckedQuantity(e) {
      const dialog = this.data.quantityDialog;
      if (!dialog || this.data.busy || this.data.pending) return;
      const step = Number(e.currentTarget.dataset.step);
      if (step !== -1 && step !== 1) return;
      const current = Number(dialog.value) || 0;
      this.setData({ 'quantityDialog.value': String(Math.min(dialog.max, Math.max(0, current + step))) });
    },
    keepDialog() {},
    closeQuantity() {
      this.setData({ quantityDialog: null });
    },
    saveCheckedQuantity() {
      const dialog = this.data.quantityDialog;
      if (!dialog || this.data.busy || this.data.pending) return;
      const quantity = Number(dialog.value);
      if (!/^\d+$/.test(dialog.value) || quantity > dialog.max) {
        hint('请输入 0 至 ' + dialog.max + ' 之间的整数');
        return;
      }
      this.closeQuantity();
      return ui.act(this, current => this.mutate(dialog.path + '/quantity', {
        expectedVersion: dialog.version, itemId: dialog.itemId, quantity,
      }, '核对数量已保存', current));
    },
    async device(method, options, consume, prepare) {
      if (this.nativeOpen || this.data.busy) return;
      const owner = session.capture(), version = this.data.root.version;
      const operation = {};
      this.nativeOpen = operation;
      this.setData({ busy: true });
      const active = () => this.nativeOpen === operation && !this.unloaded && session.isCurrent(owner);
      let value, failure;
      try {
        value = await nativeCall(method, options);
        if (value && prepare && active()) value = await prepare(value);
      } catch (error) {
        failure = error;
      }
      // 相机回调和标签解析都可能早于本页 onShow 的身份校验完成。
      while (active() && this.tradeHidden)
        await new Promise(resolve => { operation.resume = resolve; });
      if (!active()) return;
      this.nativeOpen = null;
      this.setData({ busy: false });
      if (!failure && !value) return this.load();
      return ui.act(this, current => {
        if (failure) throw failure;
        return consume(value, version, current);
      });
    },
    dismissScanError() {
      this.setData({ scanError: '' });
    },
    scan() {
      if (this.data.pending || this.data.quantityDialog) return;
      this.dismissScanError();
      const path = this.data.view === 'outbound' ? '/outbound' : '/return-check';
      const distinguishLabels = this.data.actions.set_quantity &&
        this.data.items.some(item => item.assetType === 'B_CONSUMABLE');
      return this.device('scanCode', { onlyFromCamera: false }, async ({ code, qr, scanError }, expectedVersion, current) => {
        if (scanError) { this.setData({ scanError }); return; }
        if (qr?.targetType === 'SKU') {
          const item = this.data.items.find(row => row.assetType === 'B_CONSUMABLE' && row.skuId === qr.skuId);
          if (!item) { this.setData({ scanError: '该道具不属于此订单' }); return; }
          this.setData({ quantityDialog: {
            itemId: item.itemId, name: item.name, max: item.expectedQuantity,
            value: String(item.checkedQuantity), path, version: expectedVersion,
          } });
          return;
        }
        if (!this.data.actions.scan) throw new ValidationError('本单当前无法核对该实物码');
        try {
          await this.mutate(path + '/scans', { expectedVersion, code }, '扫码成功，进度已保存', current);
        } catch (error) {
          if (!current()) return;
          if (!['QR_INVALID', 'QR_NOT_IN_ORDER', 'QR_NOT_ACTIVE'].includes(error.reason)) throw error;
          this.setData({ scanError: api.message(error) });
        }
      }, result => readScan(result, distinguishLabels));
    },
    openIssue() {
      if (!this.data.canReport) return;
      const version = this.data.view === 'receipt' ? this.data.context.receipt.version : this.data.detail.version;
      this.setData({ issueOpen: true, issueVersion: version, issueSummary: '', issueRows: [], issuePhotos: [], issueEffect: '' });
      this.addIssueItem();
      wx.setNavigationBarTitle({ title: this.data.view === 'receipt' ? '上报收货问题' : '上报使用中异常' });
    },
    closeIssue() {
      if (this.data.busy || this.data.pending) return;
      if (this.data.view === 'shipment') return this.navigationBack();
      this.setData({ issueOpen: false });
      wx.setNavigationBarTitle({ title: titles[this.data.view] });
    },
    addIssueItem() {
      this.setData({ issueRows: this.data.issueRows.concat({ itemIndex: 0, typeIndex: 0, quantity: '1' }) });
    },
    removeIssueItem(event) {
      this.setData({ issueRows: this.data.issueRows.filter((_, index) => index !== Number(event.currentTarget.dataset.index)) });
    },
    editIssueItem(event) {
      const { index, field } = event.currentTarget.dataset;
      const value = field === 'quantity' ? event.detail.value : Number(event.detail.value);
      this.setData({ ['issueRows[' + index + '].' + field]: value });
    },
    editIssueSummary(event) { this.setData({ issueSummary: event.detail.value }); },
    selectIssueEffect(event) { this.setData({ issueEffect: event.detail.value }); },
    removeDraftPhoto(e) {
      if (this.data.busy || this.data.pending) return;
      this.setData({ issuePhotos: this.data.issuePhotos.filter(photo => photo.id !== e.currentTarget.dataset.id) });
    },
    attachIssuePhoto() {
      return this.device('chooseMedia', { count: 9, mediaType: ['image'], sizeType: ["original", "compressed"], sourceType: ['camera','album'] },
        async (selection, version, current) => {
          const node = this.data.view === 'receipt' ? 'receipt_check' : 'in_use_report';
          for (const file of selection.tempFiles) {
            if (!current()) return;
            const receiptId = await materials.uploadOrder(this.rootPath, node, file.tempFilePath);
            if (current()) this.setData({ issuePhotos: this.data.issuePhotos.concat({ id: receiptId, src: file.tempFilePath }) });
          }
        });
    },
    submitIssue() {
      return ui.act(this, async (current) => {
        const scene = this.data.view === 'receipt' ? 'receipt' : 'in_use';
        const summary = this.data.issueSummary.trim(), effect = this.data.issueEffect;
        if (!summary || !effect || !this.data.issueRows.length) throw new ValidationError('请填写说明、涉及道具和处理方式');
        const keys = new Set();
        const items = this.data.issueRows.map(row => {
          const item = this.data.items[row.itemIndex], type = this.data.issueTypes[row.typeIndex].code;
          if (!item || !/^[1-9][0-9]*$/.test(row.quantity) || Number(row.quantity) > item.expectedQuantity)
            throw new ValidationError('受影响数量须在本单道具数量范围内');
          const key = item.itemId + ':' + type;
          if (keys.has(key)) throw new ValidationError('同一道具的同类问题请合并填写数量');
          keys.add(key);
          return { itemId: item.itemId, issueType: type, quantity: Number(row.quantity), description: null };
        });
        const input = { expectedVersion: this.data.issueVersion, scene, summary, effect,
          primaryIssueType: items[0].issueType, items, evidence: { evidenceIds: [], uploadReceiptIds: this.data.issuePhotos.map(photo => photo.id) } };
        try {
          const result = await api.command(this.slot, this.rootPath + '/issues', input);
          if (!current()) return;
          this.setData({ issueOpen: false });
          hint(effect === 'paused' ? '已提交问题，普通履约已暂停' : '已提交问题，订单继续履约');
          const issueId = (result.receipt || result).resourceId;
          if (issueId) {
            const url = '/pages/orders/issues?id=' + this.data.id + '&issueId=' + issueId;
            if (scene === 'in_use') wx.redirectTo({ url });
            else wx.navigateTo({ url });
          } else {
            await this.read(current);
          }
        } catch (error) {
          if (current()) this.setData({ pending: api.pending.has(this.slot) });
          if (current() && error.reason === 'VERSION_CONFLICT') {
            await this.read(current);
            if (current()) this.setData({ issueVersion: scene === 'receipt' ? this.data.context.receipt.version : this.data.detail.version });
          }
          throw error;
        }
      });
    },
    photo() {
      return this.device(
        'chooseMedia',
        { count: 9, mediaType: ['image'], sizeType: ["original", "compressed"], sourceType: ['camera', 'album'] },
        async (selection, expectedVersion, current) => {
          const node =
              this.data.view === 'outbound'
                ? this.data.photoKind
                : nodes[this.data.view],
            parts = [];
          for (const file of selection.tempFiles) {
            if (!current()) return;
            const receiptId = await materials.uploadOrder(
              this.rootPath,
              node,
              file.tempFilePath,
            );
            parts.push({
              receiptId,
              node,
              scene: node === 'return_sent' ? 'packaging' : null,
              itemId: null,
              statementId: null,
              transportLegId: null,
              capturedAt: null,
              text: null,
            });
          }
          if (current() && parts.length)
            await this.mutate(
              '/evidence',
              { expectedVersion, materials: parts },
              '照片已保存',
              current,
            );
        },
      );
    },
    async remove(e) {
      if (this.data.canRemove && !this.data.pending)
        return this.write(
          '/evidence/' + e.currentTarget.dataset.id + '/remove',
          {},
          '已移除草稿照片',
        );
    },
    async submit(e) {
      const name = e.currentTarget.dataset.action,
        view = this.data.view,
        form = this.data.form;
      if (!this.data.actions[name]) return;
      let path,
        fields = {},
        success;
      if (view === 'outbound') {
        path = '/outbound/' + name;
        if (name === 'save') fields = { remark: blank(form.remark) };
        if (
          name === 'confirm' &&
          blank(form.remark) !== blank(this.data.root.remark)
        ) {
          hint('备注有修改，请先暂存后再确认出库');
          return;
        }
        success = name === 'save' ? '出库草稿已暂存' : '已确认出库';
      } else if (view === 'receipt') {
        path = '/receipt/confirm';
        success = '已确认收货';
      } else if (view === 'shipment') {
        const at=handoverTime(form.date, form.time, this.data.root.sentAt || this.data.root.expectedArrivalAt);
        if ((!at && (name !== 'save' || form.date)) || !!form.date !== !!form.time) {
          hint('请填写完整的日期和北京时间');
          return;
        }
        path =
          '/return-shipment/' +
          (name === 'start_pickup' ? 'start-pickup' : name);
        fields =
          name === 'start_pickup'
            ? { expectedArrivalAt: at, remark: blank(form.remark) }
            : {
                sentAt: at,
                carrierName: form.handoverMethod === 'self_delivery' ? null : blank(form.carrierName),
                trackingNo: form.handoverMethod === 'self_delivery' ? null : blank(form.trackingNo),
                remark: blank(form.remark),
              };
        if(name==='send') {
          if(!form.handoverMethod){hint('请选择实际寄送或自行送回');return;}
          fields.handoverMethod=form.handoverMethod;
          fields.disputed=!!form.disputed;
        }
        success = {
          start_pickup: '已开始取回',
          send: '已确认发出',
          save: '归还信息已暂存',
        }[name];
      } else {
        path = name === 'confirm_termination' ? '/return-check/confirm-termination' : '/return-check/confirm';
        success = name === 'confirm_termination' ? '已按终止方案入库' : '归还核验已关闭，请查看实际退押进度';
      }
      const confirmations = {
        '/outbound/confirm': '确认后将登记实际出库并开始收货计时。',
        '/receipt/confirm': '请先核对实物、数量和外观。确认后将记录实际收货。',
        '/return-shipment/send':
          '请核实道具已实际发出，提交后开始计算预计核验时间。',
        '/return-shipment/start-pickup':
          '请核实已实际开始取回，并确认预计到厂时间。',
        '/return-check/confirm-termination': '请核实道具已实际到厂并逐项核对。入库后按已确认方案办理退款。',
        '/return-check/confirm':
          '请核实数量、外观、清洁及包装。确认无异常后将释放库存并处理原路退押。',
      };
      const owner = session.capture(),
        version = this.data.root.version;
      if (
        confirmations[path] &&
        !(await ui.confirm('确认本次交接？', confirmations[path]))
      )
        return;
      if (
        !session.isCurrent(owner) ||
        this.tradeHidden ||
        version !== this.data.root.version
      )
        return;
      return this.write(path, fields, success, true);
    },
    recover() {
      return ui.act(this, async (current) => {
        const intent = api.pending.get(this.slot);
        if (!intent) return this.read(current);
        try {
          await api.recover(this.slot);
        } catch (error) {
          if (error.status !== 404 || !current()) throw error;
          if (
            !(await ui.confirm(
              '恢复原操作？',
              '尚未查到原回执，将使用原请求编号和内容重试。',
            )) ||
            !current()
          )
            return;
          await api.command(this.slot, intent.path, intent.body);
        }
        if (current()) await this.read(current);
      });
    },
    refund(e) {
      wx.navigateTo({
        url: '/pages/refund/detail?id=' + e.currentTarget.dataset.id,
      });
    },
  };
};
