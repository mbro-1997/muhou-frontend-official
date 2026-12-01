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

test('scan and shared card open the same public store without a token', async()=>{
  const id="10000000000000000000000000000000";
  for(const query of [{scene:id},{id}]){
    const h=fixture('custom/factory');h.storage.clear();
    await h.page.onLoad(query);
    const read=h.page.refresh();
    assert.equal(h.pending[0].args[0],'/api/public/factories/'+id);
    assert.equal(h.pending[0].args[5].anonymous,true);
    h.pending[0].resolve({id,name:'样例工厂',mainBusiness:'布景'});await read;
    assert.equal(h.page.onShareAppMessage().path,'/pages/custom/factory?id='+id);
    assert.equal(h.load('navigation/guard.js').protectedRoute('pages/custom/form'),true);
    assert.equal(h.load('navigation/guard.js').protectedRoute('pages/custom/factory'),false);
  }
});
test('factory promotion previews the returned image and ignores duplicate taps',async()=>{
  const h=fixture('factory/profile');let shown;
  h.wx.previewImage=options=>{shown=options.urls;};
  const first=h.page.promotion();await h.page.promotion();
  assert.equal(h.pending.length,1);
  assert.equal(h.pending[0].args[0],'/api/me/factory-wechat-account/store-code');
  h.pending[0].resolve({factoryId:'f',imageUrl:'https://example.invalid/store.png'});await first;
  assert.equal(shown[0],'https://example.invalid/store.png');
});

test('branch chooser uses city for lookup, commits on branch selection, cancels without changing the form', async()=>{
  const h=fixture('factory/merchant'), p=h.page;
  const branchEvent={currentTarget:{dataset:{level:'branch'}}}, first={currentTarget:{dataset:{index:0}}};
  p.setData({...sample(h), selection:{bank:{code:'10',name:'示例银行',needBankBranch:true}}});
  const provinces=p.openChooser(branchEvent);
  assert.ok(h.pending[0].args[0].endsWith('/provinces'));
  h.pending[0].resolve([{code:'p',name:'示例省'}]); await provinces;
  const cities=p.chooseOption(first);
  assert.ok(h.pending[1].args[0].endsWith('/cities?provinceCode=p'));
  h.pending[1].resolve([{code:'c',name:'示例市'}]);await cities;
  const branches=p.chooseOption(first);
  assert.ok(h.pending[2].args[0].endsWith('/branches?bankCode=10&cityCode=c'));
  const rows=Array.from({length:73},(_,i)=>({name:'示例支行'+i,code:'b'+i}));
  h.pending[2].resolve(rows);await branches;
  assert.equal(p.data.options.length,60);p.moreOptions();assert.equal(p.data.options.length,73);
  p.searchOptions({detail:{value:'支行72'}});p.chooseOption(first);
  assert.equal(p.data.chooser,'');assert.equal(p.payload().branchCode,'b72');
  const again=p.openChooser(branchEvent);h.pending[3].resolve(rows);await again;
  assert.equal(p.data.chooser,'branch');
  const back=p.backDirectory();p.closeChooser();h.pending[4].resolve([]);await back;
  assert.equal(p.data.chooser,'');assert.equal(p.payload().cityCode,'c');assert.equal(p.payload().branchCode,'b72');
});
test('native picker offers both sizes and successful uploads keep only a temporary thumbnail and server reference',async()=>{
  const h=fixture('factory/merchant'),p=h.page;
  p.setData({...sample(h,'agent')});
  const event={currentTarget:{dataset:{name:'agentBack'}}};
  let fail=false,version=0;
  h.wx.chooseMedia=o=>{
    assert.deepEqual(Array.from(o.sizeType).sort(),['compressed','original']);
    if(fail)return o.fail({errMsg:'chooseMedia:fail cancel'});
    o.success({tempFiles:[{size:20,tempFilePath:'wxfile://tmp/'+(++version)}]});
  };
  h.wx.getFileSystemManager=()=>({readFile:o=>o.success({data:'/9j/AA=='})});
  const upload=p.photo(event);await tick();
  assert.equal(p.data.uploading,'agentBack');
  assert.equal(h.pending[0].args[3].purpose,'agent-back');
  h.pending[0].resolve({reference:'ag-back-1'});await upload;
  assert.equal(p.data.thumbnails.agentBack,'wxfile://tmp/1');
  let preview;h.wx.previewImage=o=>{preview=o.current;};p.previewDocument(event);
  assert.equal(preview,'wxfile://tmp/1');
  fail=true;await p.photo(event);assert.equal(p.data.photos.agentBack,'ag-back-1');fail=false;
  const replace=p.photo(event);await tick();h.pending[1].reject(new Error('网络中断'));await replace;
  assert.equal(p.data.photoErrorField,'agentBack');assert.equal(p.data.thumbnails.agentBack,'wxfile://tmp/1');
  p.changeRole({detail:{value:'legal'}});assert.equal(p.data.thumbnails.agentBack,'');
  assert.doesNotMatch(JSON.stringify(Array.from(h.storage)),/wxfile|ag-back-1|\/9j\//);
});
