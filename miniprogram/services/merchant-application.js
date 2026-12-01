const api = require('./trading');
const http = require('./http');
const { uuid } = require('./planning');
const { ValidationError } = require('./form-error');
const QRCode = require('../vendor/merchant-qr/index');

const root = '/api/me/factory-wechat-account';
const accountLabels = {
  not_applied: '尚未开通',
  reviewing: '微信办理中',
  need_action: '待工厂办理',
  rejected: '资料需修改',
  frozen: '账户已冻结',
  closed: '申请已作废',
  active: '微信收款账户已开通',
};
const stateLabels = {
  CHECKING: '资料校验中',
  ACCOUNT_NEED_VERIFY: '待账户验证',
  AUDITING: '微信审核中',
  REJECTED: '资料需修改',
  NEED_SIGN: '待本厂管理员签约',
  FINISH: '开户已完成',
  FROZEN: '账户已冻结',
  CANCELED: '申请已作废',
};
const accountStates = {
  CHECKING: 'reviewing',
  ACCOUNT_NEED_VERIFY: 'need_action',
  AUDITING: 'reviewing',
  REJECTED: 'rejected',
  NEED_SIGN: 'need_action',
  FINISH: 'active',
  FROZEN: 'frozen',
  CANCELED: 'closed',
};
const fields = {
  business_license_copy: 'license',
  business_license_number: 'subject',
  merchant_name: 'companyName',
  company_address: 'registeredAddress',
  legal_person: 'legalName',
  id_card_name: 'legalName',
  id_card_number: 'legalNumber',
  id_card_copy: 'legalFront',
  id_card_national: 'legalBack',
  id_card_valid_time_begin: 'legalBegin',
  id_card_valid_time: 'legalEnd',
  contact_type: 'signerRole',
  mobile_phone: 'phone',
  contact_name: 'signerRole',
  contact_id_card_number: 'signerRole',
  contact_id_doc_copy: 'agentFront',
  contact_id_doc_copy_back: 'agentBack',
  contact_id_doc_period_begin: 'agentBegin',
  contact_id_doc_period_end: 'agentEnd',
  account_bank: 'bank',
  bank_branch_id: 'branch',
  bank_name: 'branch',
  account_number: 'accountNumber',
  account_name: 'companyName',
  store_url: 'storeUrl',
  store_name: 'subject',
  merchant_shortname: 'shortName',
  owner: 'subject',
};
function summary(account) {
  return {
    ...account,
    label: accountLabels[account.accountStatus],
    lastSyncedAtText: api.displayTime(account.lastSyncedAt),
    sharingLabel: {
      active: '可用',
      restricted: '受限',
      pending: '待确认',
      unavailable: '暂不可用',
    }[account.profitSharingStatus],
    canCollect:
      account.accountStatus === 'active' &&
      account.profitSharingStatus === 'active',
  };
}
function progressView(p) {
  const remittance = p.remittance;
  const due =
    remittance &&
    Date.parse(
      (remittance.deadline || '')
        .replace(' ', 'T')
        .replace(/^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)$/, '$1+08:00')
    );
  return {
    ...p,
    label: stateLabels[p.state],
    amountText: remittance ? api.money(remittance.amountFen) : '',
    deadlineMs: Number.isFinite(due) ? due : null,
    expired: !!remittance && (!Number.isFinite(due) || due <= Date.now()),
    issues: (p.issues || []).map((issue, i) => ({
      ...issue,
      key: issue.field + '-' + i,
      target: fields[issue.field.split('.').pop()] || 'subject',
    })),
  };
}
function newDraft(form) {
  return {
    companyName: '',
    registeredAddress: form.address || '',
    shortName: form.factoryName || '',
    storeUrl: '',
    legalName: '',
    legalNumber: '',
    legalBegin: '',
    legalEnd: '',
    agentName: '',
    agentNumber: '',
    agentBegin: '',
    agentEnd: '',
    phone: '',
    accountNumber: '',
    signerRole: 'legal',
  };
}
function validate(draft, form, photos, selection, confirmed) {
  const fail = (message) => {
    throw new ValidationError(message);
  };
  if (!confirmed) fail('请先核对企业及受益人信息');
  if (!form.hasLicense && !photos.license) fail('请上传营业执照');
  if (!draft.companyName.trim() || !draft.registeredAddress.trim())
    fail('请填写执照登记名称及注册地址');
  if (
    !draft.shortName.trim() ||
    encodeURIComponent(draft.shortName.trim()).replace(/%[0-9a-f]{2}/gi, 'x')
      .length > 64
  )
    fail('商户简称须在 64 个 UTF-8 字节以内');
  if (!/^https?:\/\/[^\s/?#]+(?:[/?#][^\s]*)?$/i.test(draft.storeUrl.trim()))
    fail('请填写可直接访问的店铺链接');
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  function person(role, label) {
    const name = draft[role + 'Name'].trim(),
      number = draft[role + 'Number'].trim().toUpperCase();
    const begin = draft[role + 'Begin'],
      end = draft[role + 'End'];
    if (!name || !/^\d{17}[\dX]$/.test(number))
      fail('请核对' + label + '姓名和身份证号码');
    if (
      !begin ||
      begin < '1900-01-01' ||
      begin >= today ||
      (end !== '长期' && (!end || end < today || end <= begin))
    )
      fail('请核对' + label + '证件有效期');
    const front = photos[role + 'Front'],
      back = photos[role + 'Back'];
    if (!front || !back) fail('请上传' + label + '身份证两面');
    return { name, number, begin, end, front, back };
  }
  const legal = person('legal', '法人'),
    agent =
      draft.signerRole === 'agent' ? person('agent', '经办人') : undefined;
  if (!/^1[3-9]\d{9}$/.test(draft.phone)) fail('请填写签约人的实名手机号');
  if (!selection.bank || (selection.bank.needBankBranch && !selection.branch))
    fail('请补齐开户银行和所需支行');
  if (!/^\d{4,128}$/.test(draft.accountNumber)) fail('请核对对公银行账号');
  const data = {
    companyName: draft.companyName.trim(),
    registeredAddress: draft.registeredAddress.trim(),
    shortName: draft.shortName.trim(),
    storeUrl: draft.storeUrl.trim(),
    legalSoleOwner: true,
    legal,
    signerRole: draft.signerRole,
    phone: draft.phone,
    accountNumber: draft.accountNumber,
    profileVersion: form.profileVersion,
    bankCode: selection.bank.code,
  };
  if (agent) data.agent = agent;
  if (photos.license) data.licenseReference = photos.license;
  if (selection.bank.needBankBranch)
    Object.assign(data, {
      provinceCode: selection.province.code,
      cityCode: selection.city.code,
      branchCode: selection.branch.code,
    });
  return data;
}
function choicesPath(level, s) {
  if (level === 'bank') return '/banks';
  if (level === 'province') return '/provinces';
  if (level === 'city' && s.province)
    return '/cities?provinceCode=' + encodeURIComponent(s.province.code);
  if (level === 'branch' && s.bank && s.city)
    return (
      '/branches?bankCode=' +
      encodeURIComponent(s.bank.code) +
      '&cityCode=' +
      encodeURIComponent(s.city.code)
    );
  throw new ValidationError('请先选择开户银行和地区');
}
// 使用签名回执中的微信链接在设备内生成，不将办理链接传给第三方制码服务。
function qrImage(url) {
  if (!/^https:\/\/pay\.weixin\.qq\.com\//.test(url))
    throw new ValidationError('请刷新微信办理链接');
  const code = new QRCode(0, 1);
  code.addData(url);
  code.make();
  const n = code.getModuleCount(),
    size = n + 8,
    path = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (code.isDark(y, x))
        path.push('M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z');
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    size * 6 +
    '" height="' +
    size * 6 +
    '" viewBox="0 0 ' +
    size +
    ' ' +
    size +
    '"><rect width="100%" height="100%" fill="white"/><path d="' +
    path.join('') +
    '"/></svg>';
  return (
    'data:image/svg+xml;base64,' +
    wx.arrayBufferToBase64(Uint8Array.from(svg, (c) => c.charCodeAt(0)).buffer)
  );
}
function get(suffix = '') {
  return api.get(root + suffix);
}
async function sync() {
  return http.request(
    root + '/sync',
    'POST',
    false,
    {},
    { 'Idempotency-Key': await uuid() }
  );
}
function submit(body, key) {
  return http.request(root + '/applications', 'POST', false, body, {
    'Idempotency-Key': key,
  });
}
function relay(purpose, imageBase64) {
  return api.post(root + '/media', { purpose, imageBase64 });
}
module.exports = {
  summary,
  progressView,
  newDraft,
  validate,
  choicesPath,
  qrImage,
  get,
  sync,
  submit,
  relay,
  accountStates,
  uuid,
};
