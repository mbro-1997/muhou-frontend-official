// 跨模块共用语义色。相同状态码在特定业务中有不同文案时，由调用方提供业务名称。
const groups = {
  warning: {
    submitted: "已提交",
    awaiting_decision: "等待裁决",
    pending_confirm: "待确认",
    AUDITING: "待审核",
    paying: "付款中",
    arbitration_processing: "仲裁处理中",
    claim_processing: "索赔处理中",
    return_checking: "归还核验中",
    receipt_checking: "收货核验中",
    refunding: "退款中",
    processing: "处理中",
    pending: "待审核",
    open: "已登记",
    reported: "待处理",
    pending_label: "待贴标",
    pending_fill: "待补填",
    draft: "待完善",
    held: "临时占用",
    locked: "已锁定",
    paid_locked: "已支付锁定",
    pending_payment: "待支付",
    pending_review: "待审核",
    pending_receipt: "待收货核验",
    pending_outbound: "待出库",
    pending_accept: "待接单",
    reviewing: "审核中",
    termination_pending: "终止待回收",
  },
  info: {
    waiting_user: "等待用户",
    waiting_factory: "等待工厂",
    waiting_user_response: "等待用户确认",
  },
  success: {
    settled: "已结算",
    succeeded: "已成功",
    published: "已发布",
    valid: "有效",
    granted: "已发放",
    unused: "未使用",
    decided: "裁决完成",
    FINISH: "已开户",
    resolved: "已处理",
    active: "正常",
    online: "已上架",
    approved: "已通过",
    bound: "已绑定",
    idle: "空闲",
    renting: "租赁中",
    success: "成功",
    enabled: "启用",
    verified: "已认证",
    ready: "已就绪",
    no_issue: "无异常",
    outbound: "出库",
    return_in_transit: "归还运输中",
    accepted: "已接单",
  },
  neutral: {
    completed: "已完成",
    offline: "已下架",
    revoked: "已停用",
    cancelled: "已取消",
    released: "已释放",
    expired: "已过期",
    retired: "退库",
    refunded: "已退款",
    not_started: "尚未开始履约",
    terminated: "已终止",
    return_closed: "归还核验已关闭",
    partial_refunded: "部分已退",
    full_refunded: "全部已退",
  },
  danger: {
    frozen: "已冻结",
    restricted: "受限",
    over_budget: "超预算",
    user_appealed: "已申诉",
    supplement_required: "要求补证",
    disabled: "已停用",
    rejected: "已驳回",
    suspended: "暂停",
    failed: "失败",
    lost: "丢失",
    scrapped: "报废",
    repairing: "维修中",
    overdue_holding: "逾期占用",
    disputed_holding: "争议占用",
    overdue: "逾期未归还",
    refund_failed: "退款待处理",
    refund_exception: "退款异常",
    receipt_issue_paused: "收货问题处理中",
    in_use_issue_paused: "使用异常处理中",
    accept_timeout: "接单超时",
  },
};
export type StatusTone = keyof typeof groups;
const statuses = new Map<string, { label: string; tone: StatusTone }>();
for (const tone of Object.keys(groups) as StatusTone[])
  for (const [code, label] of Object.entries(groups[tone])) statuses.set(code, { tone, label });
// 部分接口共用 pending、active、completed，显示文案决定当前业务的含义。
const labelTones = new Map<string, StatusTone>();
for (const { label, tone } of statuses.values()) labelTones.set(label, tone);
const domainLabels: Record<StatusTone, string[]> = {
  success: ["已成功", "已启用", "已结算", "已办结", "已解决", "已同意", "已核准", "已缴清", "继续履约", "已开通", "进行中", "发布中", "已生效", "可使用", "已开户"],
  warning: ["待处理", "待审核", "待确认", "待执行", "待发放", "草稿", "归还核验", "需补充资料", "待工厂签约", "待工厂验证", "已上报", "支付中", "待贴标", "已暂停"],
  danger: ["驳回", "已停用", "已冻结", "已拒绝", "拒绝", "异常", "停用", "禁用", "冻结", "暂停服务", "待缴", "待协商", "收货异常", "超预算", "需补证", "受限"],
  info: ["等待用户确认"],
  neutral: ["已结案", "已完成", "已关闭", "已作废", "不发放", "已结束", "已使用", "未申请", "未开通"],
};
for (const [tone, labels] of Object.entries(domainLabels)) {
  for (const label of labels) labelTones.set(label, tone as StatusTone);
}

export function statusOf(code: string, caption?: string) {
  const known = statuses.get(code);
  const label = caption && caption !== code ? caption : known?.label ?? (labelTones.has(code) ? code : code ? "未知状态" : "—");
  return { label, tone: labelTones.get(label) ?? known?.tone ?? "neutral" };
}
