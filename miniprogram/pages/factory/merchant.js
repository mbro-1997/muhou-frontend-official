const ui = require('../../services/trading-page');
const merchant = require('../../services/merchant-application');
const session = require('../../session/storage');
const { hint } = require('../../services/form-error');

const nextLevel = { province: 'city', city: 'branch' };
const directoryLabels = {
  bank: '开户银行',
  province: '开户省份',
  city: '开户城市',
  branch: '开户支行',
};
const documentFields = ['legal', 'agent'].map((role) => ({
  role,
  title: role === 'legal' ? '法定代表人' : '授权经办人',
  name: role + 'Name',
  number: role + 'Number',
  front: role + 'Front',
  back: role + 'Back',
  sides: [
    { key: role + 'Front', label: '人像面' },
    { key: role + 'Back', label: '国徽面' },
  ],
  begin: role + 'Begin',
  end: role + 'End',
}));
const cleared = {
  form: null,
  draft: {},
  photos: {},
  thumbnails: {},
  uploading: '',
  photoError: '',
  photoErrorField: '',
  selection: {},
  confirmed: false,
  chooser: '',
  staged: {},
  directoryLoading: false,
  directoryError: '',
  options: [],
  search: '',
  reviewRows: [],
  issueTarget: '',
  qr: '',
  photoBusy: false,
};
function errorText(e) {
  return (
    {
      PAYMENT_CHANNEL_NOT_READY: '微信收付通渠道尚未配置，请联系平台。',
      PAYMENT_CHANNEL_UNAVAILABLE: '暂未取得微信回执，请稍后刷新原申请。',
      MERCHANT_SUBMISSION_PENDING: '微信仍在确认原提交，请稍后刷新。',
    }[e.reason] ||
    e.message ||
    '暂未取得结果，请重试'
  );
}
function wxCall(call, args) {
  return new Promise((resolve, reject) =>
    call({ ...args, success: resolve, fail: reject })
  );
}
require('../../session/page')({
  copyApplicationNumber(e) {
    const number = this.data.progress?.[e.currentTarget.dataset.field];
    if (number) wx.setClipboardData({ data: String(number) });
  },
  keyboardChanged(e) {
    const height = Math.max(0, Number(e.detail.height) || 0);
    if (height !== this.data.keyboardHeight) this.setData({ keyboardHeight: height });
  },
  data: {
    ...cleared,
    keyboardHeight: 0,
    screen: 'account',
    busy: false,
    detail: null,
    progress: null,
    message: '',
    guide: false,
    fieldLabels: directoryLabels,
    persons: documentFields,
  },
  async onShow() {
    ui.show(this);
    if (this.submitFlight) {
      const current = ui.begin(this);
      await this.submitFlight.catch(() => {});
      if (!current()) return;
    }
    if (this.data.screen === 'account' || this.data.screen === 'unknown')
      return this.load();
  },
  onHide() {
    ui.hide(this);
    if (this.data.chooser) this.closeChooser();
    this.setData({ qr: '', guide: false, keyboardHeight: 0 });
  },
  onUnload() {
    this.onSessionReset();
    ui.hide(this);
  },
  onSessionReset() {
    this.submitFlight = null;
    this.directoryRequest = null;
    this.directoryRows = null;
    this.filteredRows = null;
    this.bankRows = null;
    this.photoToken = null;
    this.submitKey = null;
  },
  onAccessLost() {
    this.onSessionReset();
    this.setData({ ...cleared, screen: 'account', progress: null });
  },
  load() {
    return ui.run(this, (current) => this.readAccount(current));
  },
  async readAccount(current, force = false) {
    if (this.tradeTimer) clearTimeout(this.tradeTimer);
    let account = await merchant.get();
    if (!current()) return;
    this.setData({
      ...cleared,
      screen: 'account',
      detail: merchant.summary(account),
      progress: null,
      qr: '',
      guide: false,
    });
    const inProcess = ['reviewing', 'need_action', 'rejected', 'frozen'];
    if (
      !inProcess.includes(account.accountStatus) &&
      !(force && account.accountStatus === 'active')
    )
      return;
    try {
      if (force) {
        account = await merchant.sync();
        if (!current()) return;
        this.setData({ detail: merchant.summary(account) });
        if (!inProcess.includes(account.accountStatus)) return;
      }
      const fact = await merchant.get('/progress');
      if (!current()) return;
      this.showProgress(fact);
      if (merchant.accountStates[fact.state] !== account.accountStatus) {
        const latest = await merchant.sync();
        if (current()) {
          this.setData({ detail: merchant.summary(latest) });
          if (latest.accountStatus === 'active') {
            clearTimeout(this.tradeTimer);
            this.setData({ progress: null });
          }
        }
      }
    } catch (error) {
      if (!current()) return;
      if (error.status === 401 || error.status === 403) throw error;
      if (error.reason === 'MERCHANT_APPLICATION_NOT_FOUND') {
        if (account.accountStatus === 'rejected') return;
        if (!force) {
          try {
            const latest = await merchant.sync();
            if (current()) this.setData({ detail: merchant.summary(latest) });
            return;
          } catch (syncError) {
            if (syncError.status === 401 || syncError.status === 403)
              throw syncError;
            error = syncError;
          }
        }
      }
      this.setData({ message: errorText(error) });
    }
  },
  showProgress(fact) {
    const progress = merchant.progressView(fact);
    this.setData({ progress });
    if (this.tradeTimer) clearTimeout(this.tradeTimer);
    if (progress.remittance && !progress.expired) {
      this.tradeTimer = setTimeout(
        () => this.showProgress(fact),
        Math.min(progress.deadlineMs - Date.now() + 1, 2147483647)
      );
    }
  },
  refresh() {
    return ui.run(this, (current) => this.readAccount(current, true));
  },
  begin(e) {
    const target = e?.currentTarget?.dataset?.target || '';
    return ui.run(this, async (current) => {
      const form = await merchant.get('/form');
      if (!current()) return;
      this.bankRows = null;
      this.submitKey = null;
      this.setData({
        ...cleared,
        screen: 'subject',
        form,
        draft: merchant.newDraft(form),
        issueTarget: target,
        message: form.channelConfigured
          ? ''
          : '微信收付通渠道尚未配置，请联系平台后继续办理。',
      });
    });
  },
  confirmSubject(e) {
    this.setData({ confirmed: e.detail.value.includes('yes') });
  },
  enterFields() {
    if (!this.data.confirmed) return;
    this.setData({ screen: 'fields', message: '' });
    this.focusIssue();
    if (!this.data.form.channelConfigured) {
      this.setData({
        message:
          '可以核对资料。微信收付通配置就绪后，可查询银行、上传证件并提交。',
      });
      return;
    }
    return ui.run(this, async (current) => {
      const banks = await merchant.get('/banks');
      if (current()) this.bankRows = banks;
    });
  },
  focusIssue() {
    if (!this.data.issueTarget) return;
    const target =
      this.data.issueTarget === 'subject'
        ? 'companyName'
        : this.data.issueTarget;
    wx.nextTick(() =>
      wx.pageScrollTo({ selector: '#field-' + target, duration: 200 })
    );
  },
  edit(e) {
    const name = e.currentTarget.dataset.name;
    if (
      this.data.busy ||
      !Object.prototype.hasOwnProperty.call(this.data.draft, name)
    )
      return;
    this.submitKey = null;
    this.setData({ ['draft.' + name]: e.detail.value });
  },
  changeRole(e) {
    const value = e.detail.value;
    if (value === this.data.draft.signerRole) return;
    this.submitKey = null;
    if (this.data.uploading.startsWith('agent')) {
      this.photoToken = null;
      this.setData({ photoBusy: false, uploading: '' });
    }
    this.setData({
      'thumbnails.agentFront': '',
      'thumbnails.agentBack': '',
      photoError: '',
      photoErrorField: '',
      'draft.signerRole': value,
      'draft.phone': '',
      'draft.agentName': '',
      'draft.agentNumber': '',
      'draft.agentBegin': '',
      'draft.agentEnd': '',
      'photos.agentFront': '',
      'photos.agentBack': '',
    });
  },
  longTerm(e) {
    this.submitKey = null;
    this.setData({
      ['draft.' + e.currentTarget.dataset.name]: e.detail.value.length
        ? '长期'
        : '',
    });
  },
  openChooser(e) {
    if (!this.data.form?.channelConfigured || this.data.busy) return;
    const { level } = e.currentTarget.dataset;
    const staged = { ...this.data.selection };
    if (level === 'branch' && !staged.bank?.needBankBranch) return;
    return this.loadDirectory(
      level === 'branch' && !staged.city ? 'province' : level,
      staged
    );
  },
  async loadDirectory(level, staged) {
    const request = {};
    this.directoryRequest = request;
    this.directoryRows = [];
    this.filteredRows = [];
    this.setData({
      chooser: level,
      staged,
      directoryLoading: true,
      directoryError: '',
      search: '',
      options: [],
      optionCount: 0,
      listTop: 0,
    });
    const owner = session.capture();
    const current = () =>
      this.directoryRequest === request && session.isCurrent(owner);
    try {
      const rows =
        level === 'bank' && this.bankRows
          ? this.bankRows
          : await merchant.get(merchant.choicesPath(level, staged));
      if (!current()) return;
      this.directoryRows = rows;
      this.filteredRows = rows;
      this.setData({ options: rows.slice(0, 60), optionCount: rows.length });
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) {
        this.onAccessLost();
        this.setData({ detail: null, message: errorText(error) });
        return;
      }
      this.setData({ directoryError: errorText(error) });
    } finally {
      if (current()) this.setData({ directoryLoading: false });
    }
  },
  retryDirectory() {
    return this.loadDirectory(this.data.chooser, this.data.staged);
  },
  backDirectory() {
    const level = this.data.chooser === 'branch' ? 'city' : 'province';
    return this.loadDirectory(level, this.data.staged);
  },
  searchOptions(e) {
    const query = e.detail.value.trim();
    this.filteredRows = (this.directoryRows || []).filter((row) =>
      row.name.includes(query)
    );
    this.setData({
      search: e.detail.value,
      options: this.filteredRows.slice(0, 60),
      optionCount: this.filteredRows.length,
      listTop: 0,
    });
  },
  moreOptions() {
    const count = this.data.options.length;
    if (count < this.filteredRows?.length)
      this.setData({ options: this.filteredRows.slice(0, count + 60) });
  },
  chooseOption(e) {
    const level = this.data.chooser,
      item = this.data.options[e.currentTarget.dataset.index];
    if (!item || this.data.directoryLoading) return;
    const staged = this.data.staged;
    if (level === 'province')
      return this.loadDirectory(nextLevel.province, {
        bank: staged.bank,
        province: item,
      });
    if (level === 'city')
      return this.loadDirectory(nextLevel.city, {
        bank: staged.bank,
        province: staged.province,
        city: item,
      });
    this.submitKey = null;
    if (level === 'bank') {
      if (
        this.data.selection.bank?.code !== item.code ||
        this.data.selection.bank?.needBankBranch !== item.needBankBranch
      )
        this.setData({ selection: { bank: item } });
    } else if (level === 'branch') {
      this.setData({ selection: { ...staged, branch: item } });
    }
    this.closeChooser();
  },
  closeChooser() {
    this.directoryRequest = null;
    this.directoryRows = null;
    this.filteredRows = null;
    this.setData({
      chooser: '',
      staged: {},
      options: [],
      search: '',
      directoryLoading: false,
      directoryError: '',
    });
  },
  previewDocument(e) {
    const path = this.data.thumbnails[e.currentTarget.dataset.name];
    if (path) wx.previewImage({ current: path, urls: [path] });
  },
  async photo(e) {
    if (
      this.data.photoBusy ||
      this.data.busy ||
      !this.data.form?.channelConfigured
    )
      return;
    const field = e.currentTarget.dataset.name;
    const purpose = {
      legalFront: 'legal-front',
      legalBack: 'legal-back',
      agentFront: 'agent-front',
      agentBack: 'agent-back',
      license: 'license',
    }[field];
    if (!purpose) return;
    const owner = session.capture(),
      token = {};
    this.photoToken = token;
    const current = () => this.photoToken === token && session.isCurrent(owner);
    this.setData({
      photoBusy: true,
      uploading: field,
      photoError: '',
      photoErrorField: '',
      message: '',
    });
    try {
      const selection = await wxCall((o) => wx.chooseMedia(o), {
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed', 'original'],
      });
      if (!current()) return;
      const file = selection.tempFiles[0];
      if (!file || file.size > 2 * 1024 * 1024)
        throw Error('图片需在 2 MiB 以内，可取消原图后重新选择');
      const fs = wx.getFileSystemManager();
      const { data } = await wxCall((o) => fs.readFile(o), {
        filePath: file.tempFilePath,
        encoding: 'base64',
      });
      if (!current()) return;
      if (!data.startsWith('/9j/') && !data.startsWith('iVBORw0KGgo'))
        throw Error('请选择 JPG 或 PNG 格式的证件图片');
      const result = await merchant.relay(purpose, data);
      if (current()) {
        this.submitKey = null;
        this.setData({
          ['photos.' + field]: result.reference,
          ['thumbnails.' + field]: file.tempFilePath,
        });
      }
    } catch (error) {
      if (current() && !/cancel/i.test(error.errMsg || ''))
        this.setData({ photoError: errorText(error), photoErrorField: field });
    } finally {
      if (current()) this.setData({ photoBusy: false, uploading: '' });
    }
  },
  payload() {
    const { draft, form, photos, selection, confirmed, detail } = this.data;
    return {
      ...merchant.validate(draft, form, photos, selection, confirmed),
      expectedVersion: detail.version,
    };
  },
  review() {
    if (this.data.photoBusy || this.data.busy) return;
    try {
      const d = this.payload(),
        s = this.data.selection,
        person = d.agent || d.legal;
      this.setData({
        screen: 'review',
        message: '',
        reviewRows: [
          ['经营主体', d.companyName],
          ['执照注册地址', d.registeredAddress],
          ['商户简称', d.shortName],
          ['店铺主页', this.data.form.factoryName + '（平台提供店铺码）'],
          [
            '本厂签约人',
            person.name + (d.agent ? '（授权经办人）' : '（法定代表人）'),
          ],
          ['预留手机', d.phone.slice(0, 3) + '****' + d.phone.slice(-4)],
          ['法人证件', '尾号 ' + d.legal.number.slice(-4)],
          ...(d.agent
            ? [['经办人证件', '尾号 ' + d.agent.number.slice(-4)]]
            : []),
          ['结算户名', d.companyName],
          ['开户银行', s.bank.name],
          ...(s.branch ? [['开户支行', s.branch.name]] : []),
          [
            '对公账号',
            d.accountNumber.length > 4
              ? '尾号 ' + d.accountNumber.slice(-4)
              : '已填写',
          ],
        ].map(([label, value]) => ({ label, value })),
      });
    } catch (error) {
      hint(error.message);
    }
  },
  back() {
    if (this.data.busy || this.data.photoBusy) return;
    this.setData({
      screen:
        { review: 'fields', fields: 'subject', subject: 'account' }[
          this.data.screen
        ] || 'account',
      message: '',
    });
    if (this.data.screen === 'account') {
      this.onSessionReset();
      this.setData(cleared);
      return this.load();
    }
  },
  submit() {
    return ui.run(this, async (current) => {
      if (this.data.screen !== 'review') return;
      const payload = this.payload(),
        key = this.submitKey || (await merchant.uuid());
      if (!current()) return;
      this.submitKey = key;
      this.setData({ screen: 'unknown', message: '正在确认微信受理结果。' });
      const flight = merchant.submit(payload, key);
      this.submitFlight = flight;
      try {
        await flight;
      } catch (error) {
        if (!current()) return;
        if (error.status === 401 || error.status === 403) throw error;
        if (
          error.status === 409 ||
          !error.outcome ||
          error.outcome === 'unknown' ||
          error.status >= 500
        ) {
          this.setData({
            ...cleared,
            screen: 'unknown',
            progress: null,
            message: '提交结果待确认，请查询原申请。',
          });
          return;
        }
        this.submitKey = null;
        this.setData({
          screen: 'fields',
          message:
            error.status === 400
              ? '请核对资料，过期的证件图片需重新上传。'
              : errorText(error),
        });
        return;
      } finally {
        if (this.submitFlight === flight) this.submitFlight = null;
      }
      if (!current()) return;
      this.submitKey = null;
      this.setData({ ...cleared, screen: 'unknown', message: '' });
      await this.readAccount(current);
    });
  },
  showCode(e) {
    const sign = e.currentTarget.dataset.kind === 'sign';
    const url = this.data.progress?.[sign ? 'signUrl' : 'legalValidationUrl'];
    if (!url) return;
    if (url === '/api/me/simulation/merchant-action') {
      return ui.run(this, async (current) => {
        await require('../../services/simulation').ownerAction(
          'merchant-action',
          {
            id: this.data.progress.applymentId,
            action: sign ? 'sign' : 'verify',
          }
        );
        if (current()) await this.readAccount(current, true);
      });
    }
    try {
      this.setData({
        qr: merchant.qrImage(url),
        qrTitle: sign ? '本厂申请单管理员扫码签约' : '法定代表人扫码验证',
      });
    } catch (error) {
      hint(error.message);
    }
  },
  closeCode() {
    this.setData({ qr: '' });
  },
  toggleGuide() {
    this.setData({ guide: !this.data.guide });
  },
});
