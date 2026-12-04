const test = require("node:test");
const assert = require("node:assert/strict");
const { fixture } = require("./web-fixture.cjs");

test("状态颜色按实际业务文案区分相同的后端状态码", () => {
  const { statusOf } = fixture().load("utils/status.ts");
  for (const [code, caption, tone] of [
    ["active", "已启用", "success"], ["settled", "已结算", "success"],
    ["pending", "待处理", "warning"], ["draft", "草稿", "warning"],
    ["active", "冻结", "danger"], ["waiting_user", "等待用户", "info"],
  ]) {
    assert.equal(statusOf(code, caption).tone, tone);
    assert.equal(statusOf(code, caption).label, caption);
  }
  assert.equal(statusOf("future_status").label, "未知状态");
});

test("结算金额支持整数分、大额字符串、负数、零和缺失值", () => {
  const { formatYuan } = fixture().load("utils/format.ts");
  for (const [amount, caption] of [
    [123400, "1,234"], ["123450", "1,234.50"], ["-1", "-0.01"],
    ["900719925474099301", "9,007,199,254,740,993.01"], [0, "0"], [null, "—"],
  ]) assert.equal(formatYuan(amount), caption);
});

test("树搜索只保留匹配项及上级，展开的节点不包含叶子且不改变原始树", () => {
  const { filterTree, branchIds } = fixture().load("utils/menu-tree.ts");
  const root = [{ id: "directory", children: [{ id: "view", children: [
    { id: "read", children: [] }, { id: "sensitive", children: [] },
  ] }] }];
  const hits = filterTree(root, node => node.id === "sensitive");
  assert.deepEqual(Array.from(branchIds(hits)), ["directory", "view"]);
  assert.deepEqual(Array.from(hits[0].children[0].children, node => node.id), ["sensitive"]);
  assert.equal(root[0].children[0].children.length, 2);
});
