const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./support/planning-fixture.cjs');
const root = '/api/me/factory-wechat-account';
const tick = () => new Promise((resolve) => setImmediate(resolve));
function sample(h, role = 'legal') {
  const service = h.load('services/merchant-application.js');
  const form = {
    factoryName: '示例工厂',
    hasLicense: true,
    channelConfigured: true,
    profileVersion: 3,
  };
  const draft = {
    ...service.newDraft(form),
    companyName: '示例有限公司',
    registeredAddress: '示例地址',
    storeUrl: 'https://example.invalid/store',
    signerRole: role,
    legalName: '示例法人',
    legalNumber: '110000200001010010',
    legalBegin: '2020-01-01',
    legalEnd: '长期',
    phone: '13800000000',
    accountNumber: '123456789',
  };
  const photos = { legalFront: 'legal-front-ref', legalBack: 'legal-back-ref' };
  const selection = {
    bank: { code: '100', name: '示例银行', needBankBranch: false },
  };
  return {
    form,
    draft,
    photos,
    selection,
    confirmed: true,
    detail: { version: 3 },
  };
}
test('already open reads only the account and distinguishes collection eligibility', async () => {
  for (const status of ['active', 'pending', 'restricted']) {
    const h = fixture('factory/merchant'),
      job = h.page.load();
    assert.equal(h.pending[0].args[0], root);
    h.pending[0].resolve({
      accountStatus: 'active',
      profitSharingStatus: status,
      subMerchantMasked: '****1234',
      onboardingAvailable: false,
    });
    await job;
    assert.equal(h.pending.length, 1);
    assert.equal(h.page.data.detail.label, '微信收款账户已开通');
    assert.equal(h.page.data.detail.canCollect, status === 'active');
    assert.equal(h.page.data.progress, null);
  }
});
test('signed application under review returns to original and is not an open account', async () => {
  const h = fixture('factory/merchant'),
    job = h.page.load();
  h.pending[0].resolve({
    accountStatus: 'reviewing',
    profitSharingStatus: 'pending',
  });
  await tick();
  assert.equal(h.pending[1].args[0], root + '/progress');
  h.pending[1].resolve({
    state: 'AUDITING',
    signState: 'SIGNED',
    requestNo: 'original',
    issues: [],
  });
  await job;
  assert.equal(h.page.data.progress.requestNo, 'original');
  assert.equal(h.page.data.detail.canCollect, false);
});
test('live completion synchronizes the account before displaying success', async () => {
  const h = fixture('factory/merchant'),
    job = h.page.load();
  h.pending[0].resolve({ accountStatus: 'need_action' });
  await tick();
  h.pending[1].resolve({ state: 'FINISH', signState: 'SIGNED' });
  await tick();
  assert.equal(h.pending[2].args[0], root + '/sync');
  h.pending[2].resolve({
    accountStatus: 'active',
    profitSharingStatus: 'pending',
  });
  await job;
  assert.equal(h.page.data.progress, null);
  assert.equal(h.page.data.detail.accountStatus, 'active');
});
test('bank directory on field entry, dependent selections cleared on bank change', async () => {
  const h = fixture('factory/merchant');
  h.page.setData(sample(h));
  const job = h.page.enterFields();
  assert.equal(h.pending[0].args[0], root + '/banks');
  h.pending[0].resolve([{ code: '1', name: '银行', needBankBranch: true }]);
  await job;
  h.page.setData({
    selection: {
      province: { code: 'p' },
      city: { code: 'c' },
      branch: { code: 'x' },
    },
  });
  await h.page.openChooser({ currentTarget: { dataset: { level: 'bank' } } });
  h.page.chooseOption({ currentTarget: { dataset: { index: 0 } } });
  assert.deepEqual(Object.keys(h.page.data.selection), ['bank']);
  const svc = h.load('services/merchant-application.js');
  assert.throws(() => h.page.payload(), /支行/);
  assert.equal(
    svc.choicesPath('branch', { bank: { code: '1' }, city: { code: 'c' } }),
    '/branches?bankCode=1&cityCode=c'
  );
});
test('unconfigured channel allows local review of fields without channel calls', async () => {
  const h = fixture('factory/merchant'),
    data = sample(h);
  data.form.channelConfigured = false;
  h.page.setData(data);
  await h.page.enterFields();
  await h.page.openChooser({ currentTarget: { dataset: { level: 'bank' } } });
  assert.equal(h.page.data.screen, 'fields');
  assert.equal(h.pending.length, 0);
});
test('signing as an agent requires separate documents; review masks sensitive values', () => {
  const h = fixture('factory/merchant');
  h.page.setData(sample(h, 'agent'));
  assert.throws(() => h.page.payload(), /经办人/);
  h.page.changeRole({ detail: { value: 'legal' } });
  h.page.edit({
    currentTarget: { dataset: { name: 'phone' } },
    detail: { value: '13800000000' },
  });
  assert.equal(h.page.payload().agent, undefined);
  h.page.review();
  assert.equal(h.page.data.screen, 'review');
  assert.doesNotMatch(
    JSON.stringify(h.page.data.reviewRows),
    /110000200001010010|123456789|13800000000/
  );
});
test('uncertain submission queries original application without re-posting', async () => {
  const h = fixture('factory/merchant');
  h.page.setData({ ...sample(h), screen: 'review' });
  const submit = h.page.submit();
  await tick();
  assert.equal(h.pending[0].args[0], root + '/applications');
  assert.ok(h.pending[0].args[4]['Idempotency-Key']);
  assert.equal(h.page.data.screen, 'unknown');
  h.pending[0].reject({ status: 503, outcome: 'unknown' });
  await submit;
  assert.equal(Object.keys(h.page.data.draft).length, 0);
  const read = h.page.load();
  h.pending[1].resolve({ accountStatus: 'reviewing' });
  await tick();
  h.pending[2].resolve({ state: 'CHECKING', requestNo: 'original' });
  await read;
  assert.deepEqual(
    h.pending.map((x) => x.args[1]),
    ['POST', 'GET', 'GET']
  );
});
test('remittance deadline, rejection location and QR use returned values', () => {
  const h = fixture(),
    svc = h.load('services/merchant-application.js');
  h.setNow(Date.parse('2031-01-02T00:00:00+08:00'));
  const result = svc.progressView({
    state: 'ACCOUNT_NEED_VERIFY',
    remittance: { amountFen: 23, deadline: '2031-01-01 23:59:59' },
    issues: [],
  });
  assert.equal(result.expired, true);
  assert.equal(result.amountText, '0.23');
  assert.equal(
    svc.progressView({
      state: 'REJECTED',
      issues: [{ field: 'account_info.bank_name', reason: '支行资料' }],
    }).issues[0].target,
    'branch'
  );
  h.wx.arrayBufferToBase64 = (b) => Buffer.from(b).toString('base64');
  assert.match(
    svc.qrImage('https://pay.weixin.qq.com/example'),
    /^data:image\/svg\+xml;base64,/
  );
  assert.throws(() => svc.qrImage('https://example.invalid'), /刷新/);
});
