import { formatField, shortCode } from "../../utils/format";
export type Dashboard = {
  asOf: string;
  pending: string;
  waitingUser: string;
  waitingFactory: string;
  dueToday: string;
  caseGroups: { caseType: string; count: string }[];
  channelAlerts: { reasonCode: string; count: string }[];
  attentionItems: {
    caseId: string;
    title: string;
    sourceModule: string;
    sourceId: string | null;
    caseStatus: string;
    sourceStatus: string | null;
    deadlineAt: string | null;
  }[];
};
export type Row = Record<string, any>;
export const pages: Record<string, { title: string; endpoint: string; filters: string[] }> = {
  dashboard: { title: "运营总览", endpoint: "dashboard", filters: [] },
  cases: { title: "统一案件", endpoint: "cases", filters: ["caseType", "caseStatus", "keyword"] },
  accounts: { title: "管理员账号", endpoint: "system/accounts", filters: ["keyword", "enabled"] },
  "role-grants": { title: "角色授权", endpoint: "system/role-grants", filters: [] },
  rules: { title: "平台规则", endpoint: "platform-rules", filters: ["status", "ruleCode"] },
  audits: {
    title: "操作审计",
    endpoint: "system/audits",
    filters: ["adminUserId", "targetModule", "resultStatus", "from", "until"],
  },
  users: { title: "用户查询", endpoint: "users", filters: ["keyword", "status", "studentStatus"] },
};
export const labels: Record<string, string> = {
  priority: "优先级",
  relatedParty: "关联主体",
  updatedAt: "最近变化",
  creditScore: "信用分",
  outstandingCompensation: "待缴赔付",
  target: "目标对象",
  keyword: "关键词",
  id: "编号",
  userId: "用户编号",
  username: "登录名",
  password: "初始密码",
  reason: "操作原因",
  enabled: "账号状态",
  roleCode: "角色",
  identityEnabled: "管理员身份",
  lastLoginAt: "最近登录",
  menuIds: "授权节点",
  ruleCode: "规则编码",
  ruleTitle: "标题",
  ruleVersion: "版本",
  ruleScope: "适用身份",
  contentType: "内容类型",
  contentText: "正文",
  contentUrl: "内容链接",
  isRequired: "必读",
  forceReaccept: "重新同意",
  status: "状态",
  caseNo: "案件号",
  caseType: "案件类型",
  caseStatus: "案件状态",
  title: "标题",
  summary: "摘要",
  demand: "用户诉求",
  mainConflict: "主要矛盾",
  contextId: "客服上下文编号",
  sourceType: "业务类型",
  sourceId: "业务编号",
  resolutionSummary: "解决说明",
  resultRefs: "结果引用",
  beneficiaryUserId: "受益用户编号",
  templateId: "券模板编号",
  source: "业务来源",
  deadlineAt: "处理期限",
  version: "版本",
  adminUserId: "操作者",
  targetModule: "来源模块",
  from: "起始时间",
  until: "截止时间",
  resultStatus: "执行结果",
  operationCode: "操作",
  permissionCode: "权限",
  targetType: "对象类型",
  targetId: "对象编号",
  traceId: "追踪号",
  createdAt: "创建时间",
  resultMessage: "结果说明",
  changes: "变更字段",
  nickname: "昵称",
  phoneMasked: "手机",
  userStatus: "账号状态",
  registrationStatus: "注册状态",
  businessRole: "业务身份",
  realnameStatus: "实名状态",
  studentStatus: "学生认证",
  studentValidUntil: "学生有效期",
  ruleVersions: "已同意版本",
  asOf: "统计时点",
  pending: "待处理",
  waitingUser: "等待用户",
  waitingFactory: "等待工厂",
  dueToday: "今日到期",
  caseGroups: "案件分组",
  channelAlerts: "渠道预警",
  attentionItems: "需要关注",
  count: "数量",
  reasonCode: "原因",
  caseId: "案件编号",
  sourceModule: "业务模块",
  sourceStatus: "业务状态",
  field: "字段",
  before: "变更前",
  after: "变更后",
};
export const filterStates: Record<string, Record<string, string>> = {
  caseStatus: {
    pending: "待处理",
    waiting_user: "等待用户",
    waiting_factory: "等待工厂",
    closed: "已结案",
    cancelled: "已取消",
  },
  status: { active: "正常", disabled: "停用", locked: "锁定" },
  studentStatus: {
    unverified: "未认证",
    pending: "待审核",
    approved: "已认证",
    rejected: "已驳回",
    expired: "已过期",
  },
  resultStatus: { success: "成功", failed: "失败", rejected: "拒绝" },
};
export const listColumns: Record<string, string[]> = {
  cases: ["caseNo", "caseType", "title", "relatedParty", "caseStatus", "priority", "deadlineAt", "updatedAt"],
  accounts: ["userId", "username", "roleCode", "identityEnabled", "enabled", "lastLoginAt"],
  audits: [
    "id",
    "adminUserId",
    "operationCode",
    "target",
    "caseId",
    "resultStatus",
    "traceId",
    "createdAt",
  ],
  users: [
    "userId",
    "nickname",
    "phoneMasked",
    "businessRole",
    "userStatus",
    "studentStatus",
    "creditScore",
    "outstandingCompensation",
    "lastLoginAt",
  ],
};
export const listNames: Record<string, string> = {
  cases: "案件列表",
  accounts: "管理员列表",
  audits: "操作记录",
  users: "用户列表",
};
export const stateText: Record<string, string> = {
  factory_onboarding_review: "工厂入驻审核",
  factory_profile_change_review: "工厂资料变更审核",
  factory_change: "工厂资料变更",
  factory_material_read: "查看工厂材料",
  prop_material_read: "查看道具材料",
  factory_material_view: "查看工厂材料",
  prop_material_view: "查看道具材料",
  trade_detail_read: "查看交易详情",
  verification_material_cleanup: "清理认证材料",
  verification_material: "认证材料",
  factory_profile: "工厂资料",
  factory_onboarding_audit: "工厂入驻申请",
  factory_profile_change_audit: "工厂资料变更申请",
  factory_invitation_create: "生成工厂邀请码",
  factory_invite_code: "工厂邀请码",
  realname_sensitive_view: "查看实名敏感资料",
  realname_approve: "通过实名认证",
  user_realname_verification: "实名认证申请",
  sku: "道具",
  approve_prop_sku: "通过道具审核",
  reject_prop_sku: "驳回道具审核",
  approve_factory_onboarding: "通过工厂入驻",
  approve_prop_stock: "通过库存调整",
  reject_prop_stock: "驳回库存调整",
  approve_prop_sn: "通过逐件实物调整",
  prop_stock_adjustment_audit: "数量库存调整",
  prop_sn_adjustment_audit: "实物库存调整",
  issue_qr: "签发道具标签",
  approve_prop_qr_exception: "通过二维码异常审核",
  prop_qr_exception_record: "二维码异常记录",
  refund_order_line: "退款明细",
  payment_order: "支付单",
  compensation_receivable: "订单补缴",
  transport_order: "运输单",
  order_issue: "订单问题",
  return_verification: "归还核验",
  claim: "索赔",
  arbitration_case: "仲裁案件",
  arbitration_decision: "仲裁裁决",
  extension_application: "延期申请",
  custom_requirement: "定制需求",
  custom_quote: "定制报价",
  custom_order: "定制订单",
  custom_after_sale: "定制售后",
  user_coupon: "用户持券",
  platform_admin: "平台管理员",
  pending: "待处理",
  waiting_user: "等待用户",
  waiting_factory: "等待工厂",
  prop_sku_review: "SKU 资料审核",
  stock_adjustment_review: "库存调整审核",
  prop_sku_status_review: "上下架审核",
  qr_exception: "二维码异常",
  realname_review: "实名审核",
  student_verification_review: "学生认证审核",
  factory_onboarding: "工厂入驻审核",
  factory_profile_change: "工厂资料变更",
  sku_audit: "SKU 资料申请",
  sn_adjustment: "实物库存调整",
  stock_adjustment: "数量库存调整",
  rental_order: "租赁订单",
  refund_order: "退款单",
  prop_sku_audit: "SKU 资料申请",
  prop_sku_adjustment_request: "SKU 调整申请",
  stock_adjustment_request: "库存调整申请",
  locked: "已锁定",
  buyer: "租赁方",
  factory: "工厂",
  closed: "已结案",
  cancelled: "已取消",
  active: "有效",
  disabled: "已停用",
  verified: "已认证",
  unverified: "未认证",
  approved: "已通过",
  rejected: "已驳回",
  expired: "已过期",
  success: "成功",
  failed: "失败",
  customer_service: "微信客服",
  demander: "租赁方",
  supplier: "工厂",
  admin: "管理员",
};
export function displayCell(row: Row, key: string): string {
  if (key === "target") return [stateText[row.targetType] || "其他业务对象", row.targetId && shortCode(row.targetId)].filter(Boolean).join(" · ");
  if (key === "title" && row.source)
    return [row.title, stateText[row.source.sourceType] || "其他业务来源", row.source.sourceId && shortCode(row.source.sourceId)]
      .filter(Boolean)
      .join(" · ");
  if (row[key] == null && ["enabled", "identityEnabled"].includes(key)) return "—";
  if (key === "sourceModule") return row[key] ? moduleName(String(row[key])) : "—";
  if (key === "enabled") return row.enabled ? "启用" : "停用";
  if (key === "identityEnabled") return row.identityEnabled ? "有效" : "停用";
  if (key === "deadlineAt" && !row[key]) return "未设置";
  if (!(key in row)) return "—";
  if (row[key] && ["operationCode", "targetType", "caseType", "sourceType"].includes(key)) return stateText[row[key]] ?? ({ operationCode: "其他审计操作", caseType: "其他案件类型" }[key] || "其他业务对象");
  if (["title", "username", "nickname", "reason", "description"].includes(key)) return format(row[key]);
  return stateText[String(row[key])] || format(row[key]);
}

export const names = (row: Row) => Object.keys(labels).filter((key) => key in row && key !== "password");

function format(value: unknown): string {
  if (value == null) return "—";
  if (Array.isArray(value)) return value.map(format).join("；") || "无";
  if (typeof value === "boolean") return value ? "是" : "否";
  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => (labels[key] || key) + " " + format(item))
      .join(" · ");
  }
  return formatField(String(value));
}
export const ruleChoices: Record<string, string> = {
  all_user: "全部用户",
  demander: "租赁方",
  supplier: "工厂方",
  admin: "管理员",
  markdown: "Markdown 文本",
  html: "HTML 正文",
  url: "链接",
};
export const opts: Record<string, string[]> = {
  ruleScope: ["all_user", "demander", "supplier", "admin"],
  contentType: ["markdown", "html", "url"],
  sourceType: [
    "factory_onboarding",
    "rental_order",
    "payment_order",
    "refund_order",
    "compensation_receivable",
    "transport_order",
    "order_issue",
    "return_verification",
    "claim",
    "arbitration_case",
    "extension_application",
    "custom_requirement",
    "custom_quote",
    "custom_order",
    "custom_after_sale",
  ],
};

const modules: Record<string, string> = {
  "01": "登录与账号", "02": "道具与库存", "03": "方案与清单", "04": "租赁订单",
  "05": "物流与出入库", "06": "仲裁", "07": "评价与信用", "08": "后台管理",
  "09": "微信客服", "10": "分享与共创", "11": "定制购买", "12": "优惠券运营",
};
export function moduleName(code: string) { return modules[code] || stateText[code] || "其他模块"; }
