const stageNames = {
  all: '全部', pending_acceptance: '待接单', pending_outbound: '待出库', pending_receipt: '待收货',
  renting: '租赁中', returning: '归还中', pending_review: '待评价', completed: '已完成', closed: '已关闭',
};
const filters = Object.entries(stageNames).map(([code, label]) => ({ code, label }));
const special = {
  factory_pending: '待处理', overdue: '逾期未还', return_in_transit: '归还途中',
  return_checking: '待归还核验', return_closed: '已核验，待结清', exceptions: '异常处理', refund_exception: '退款异常',
};
const aliases = { pending_accept: 'pending_acceptance', accepted: 'pending_outbound', cancelled: 'closed' };
const detailNames = {
  ...stageNames, pending_accept: '等待接单', pending_receipt: '待收货核验', receipt_checking: '收货核验中',
  overdue: '逾期未还', return_in_transit: '归还途中', return_checking: '待归还核验',
  return_closed: '已核验，待结清', pending_freight_declaration: '待申报运费',
  manual_rejected: '工厂拒单', timeout_rejected: '接单超时', user_cancelled: '用户取消', cancelled: '已取消',
};
const notices = { extension: '租期延期', claim: '索赔', arbitration: '仲裁', refund_failed: '退款异常', overdue: '逾期' };
const order = '/pages/factory/order?id=';
const fulfill = '/pages/factory/fulfillment?id=';
const dispute = '/pages/factory/disputes?orderId=';
const routes = {
  accept: ['接单', order, '&action=accept'], reject: ['拒单', order, '&action=reject'],
  outbound: ['出库留证', fulfill, '&view=outbound'], start_pickup: ['工厂取回', fulfill, '&view=shipment'],
  return_check: ['归还核验', fulfill, '&view=returnCheck'], view_return_result: ['核验结果', fulfill, '&view=complete'],
  transport_expense: ['运费资料', '/pages/factory/expense?id='], view_settlement: ['查看结算', '/pages/factory/settlements'],
  view_extension: ['租期延期申请', '/pages/factory/extensions?orderId='], create_claim: ['发起索赔', dispute, '&create=1'],
  view_claim: ['索赔记录', dispute, '&kind=claims'], view_arbitration: ['查看仲裁', dispute, '&kind=arbitrations'],
  view_receivable: ['查看补缴', dispute, '&kind=compensation-receivables'], view_refunds: ['退款记录', order, '&action=view_refunds'],
  contact_support: ['咨询此订单', '/pages/service/index?type=rental_order&id='],
  submit_review: ['评价租赁方', '/pages/reviews/detail?type=rental_order&id='],
};
function visibleActions(row, now = Date.now()) {
  return (row.availableActions || []).filter(code => routes[code] &&
    (!['accept', 'reject'].includes(code) || Date.parse(row.acceptDeadlineAt) > now)).map(code => {
    const [label, path, suffix = ''] = routes[code];
    return { code, label: code === 'transport_expense' && row.stageDetail === 'pending_freight_declaration' ? '申报运费' : label,
      url: code === 'view_settlement' ? path : path + encodeURIComponent(row.id) + suffix };
  });
}
function normalize(view) {
  return aliases[view] || (stageNames[view] || special[view] ? view : 'all');
}
module.exports = { filters, stageNames, detailNames, notices, special, normalize, visibleActions };
