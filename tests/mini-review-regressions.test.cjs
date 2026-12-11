const test = require("node:test");
const assert = require("node:assert/strict");
const { fixture } = require("./support/planning-fixture.cjs");

test("scroll and stale-response guards do not read storage; external debug writes synchronize on foreground", () => {
  const f = fixture("props/reviews");
  const owner = f.session.capture();
  let reads = 0;
  f.wx.getStorageSync = () => { reads++; return "another-user"; };
  for (let i = 0; i < 200; i++) {
    f.page.onPageScroll({ scrollTop: i });
    assert.equal(f.session.isCurrent(f.session.capture()), true);
  }
  assert.equal(reads, 0);
  f.session.syncFromStorage();
  assert.equal(reads, 1);
  assert.equal(f.session.isCurrent(owner), false);
  assert.equal(fixture("plan/create").page.onPageScroll, undefined);
});

test("COS 拒绝原码下载时保留业务会话，也不向 COS 发送会话", async () => {
  const f = fixture();
  const image = {url:"https://cos.example.invalid/code?q-signature=abc%2Fdef&x=1", expiresAt:"2099-01-01T00:00:00Z"};
  for (const statusCode of [401, 403]) {
    f.wx.downloadFile = opts => {
      assert.equal(opts.url, image.url);
      assert.equal(opts.header, undefined);
      opts.success({statusCode, tempFilePath:"error.xml"});
    };
    await assert.rejects(f.api.downloadLabelCode(image), /图片下载失败/);
    assert.ok(f.session.token());
  }
});

test("审核快照同一定位复用签名，预览到期才续签；新会话重新鉴权", async () => {
  const f = fixture();
  const locator = { sourceType: "sku_audit", sourceId: "audit", section: "before", index: 1 };
  f.setNow(Date.parse("2026-11-30T10:59:30+08:00"));
  f.load("components/prop-image/index.js");
  const make = () => ({ ...f.component.methods, attachedToPage: true, data: { locator },
    setData(v) { Object.assign(this.data, v); } });
  const a = make(), b = make();
  let preview;
  f.wx.previewImage = options => { preview = options.current; };
  const url = "https://cos.example.invalid/p?q-signature=ab%2Bcd&v=1";
  const loading = Promise.all([a.load(), b.load()]);
  assert.equal(f.pending.length, 1);
  assert.equal(f.pending[0].args[0], "/api/me/prop-materials/view");
  assert.equal(f.pending[0].args[1], "POST");
  assert.deepEqual(f.pending[0].args[3], locator);
  f.pending[0].resolve({url, expiresAt:"2026-11-30T11:00:00+08:00"});
  await loading;
  await b.preview();
  assert.equal(f.pending.length, 1);
  assert.equal(preview, url);
  assert.equal(a.data.source, b.data.source);
  f.setNow(Date.parse("2026-11-30T11:00:01+08:00"));
  const renewing = a.preview();
  assert.deepEqual(f.pending[1].args[3], locator);
  f.pending[1].resolve({url:url + "&renew=2", expiresAt:"2099-01-01T00:00:00Z"});
  await renewing;
  assert.equal(preview, a.data.source);
  assert.equal(preview, url + "&renew=2");
  f.session.replace("second");
  const denied = a.preview();
  f.pending[2].reject(Object.assign(Error("无权限"), {status:403}));
  await denied;
  assert.equal(a.data.source, "");
  assert.equal(preview, url + "&renew=2");
});

test("factory tab can load with no mounted tab bar and nested defaults reset for each session", async () => {
  const f = fixture("mine/index", { roleCode: "supplier", registrationStage: "factory_bound" });
  const p = f.page;
  p.getTabBar = () => null;
  const loading = p.resolveRoot();
  await new Promise(resolve => setImmediate(resolve));
  f.pending.shift().resolve({ id: "factory", factoryStatus: "active" });
  await loading;
  assert.equal(p.data.rootReady, true);
  const original = p.data.factoryMenus[0].items[0].url;
  for (const token of ["second", "third"]) {
    p.data.factoryMenus[0].items[0].url = "/previous-user";
    f.session.replace(token);
    assert.equal(p.data.factoryMenus[0].items[0].url, original);
  }
});

test("non-lazy public thumbnail with no slide activation flag uses the stable URL directly", async () => {
  const f = fixture();
  f.load("components/public-prop-image/index.js");
  const c = { ...f.component.methods,
    data: { image: { cacheKey: "cover", thumbnailUrl: "https://cdn.invalid/a.jpg", url: "https://cdn.invalid/b.jpg" }, skuId: "sku", lazy: false },
    setData(v) { Object.assign(this.data, v); } };
  f.component.lifetimes.ready.call(c);
  assert.equal(c.data.src, c.data.image.thumbnailUrl);
  c.data.image = { ...c.data.image, thumbnailUrl: "https://new-cdn.invalid/a.jpg" };
  await c.sync();
  assert.equal(c.data.src, c.data.image.thumbnailUrl);
  assert.equal(f.pending.length, 0);
});

test("context accepts an additive field but only known context values reach the caller", async () => {
  const f = fixture(undefined, {}, true);
  const http = f.load("services/http.js");
  const context = { userId: "123456789abc4def8123456789abcdef", nickname:"测试", roleCode:"demander",
    userStatus:"active", registrationStage:"demander_bound", accessMode:"normal", nextAction:"ENTER_DEMANDER_HOME" };
  const reply = data => f.wire.at(-1).success({statusCode:200, data:{code:"OK", message:"成功",
    traceId:"00000000000040008000000000000001", data}});
  const first = http.request("/api/me/context");
  reply({...context, futureField:"future"});
  assert.deepEqual(JSON.parse(JSON.stringify(await first)), context);
  const invalid = http.request("/api/me/context");
  reply({...context, roleCode:42, futureField:"future"});
  await assert.rejects(invalid);
});

test("material upload expires only the session that received a valid login rejection", async () => {
  const f = fixture(undefined, {}, true);
  const verification = f.load("services/verification.js");
  const request = verification.upload("prop", "photo.jpg", "prop_image");
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.uploads.length, 1);
  f.uploads[0].success({ statusCode: 401, data: JSON.stringify({code:"UNAUTHORIZED", reasonCode:"LOGIN_REQUIRED",
    message:"请重新登录", data:null, traceId:"00000000000040008000000000000001"}) });
  await assert.rejects(request, { reason: "LOGIN_REQUIRED", status: 401 });
  assert.equal(f.session.token(), "");
});

test("factory pending orders load the next page once on repeated bottom events", async () => {
  const f = fixture("home/index");
  const p = f.page;
  p.setData({rootReady:true, factoryRoot:true, tradePage:1, tradeTotal:"2", tradeOrders:[{id:"first"}]});
  p.tradeRevision = f.load("services/trading.js").revision.orders;
  const run = p.onReachBottom();
  await p.onReachBottom();
  assert.equal(f.pending.length, 1);
  assert.equal(f.pending[0].args[0], "/api/me/factory-orders?format=stage&view=factory_pending&page=2");
  f.pending[0].resolve({ total:"2", items:[{id:"next", displayStatus:"pending_accept", amounts:{rentFen:100}, paidFen:100, refundedFen:0, deductedFen:0}] });
  await run;
  assert.equal(p.data.tradePage, 2);
  assert.deepEqual(Array.from(p.data.tradeOrders, item => item.id), ["first","next"]);
});
