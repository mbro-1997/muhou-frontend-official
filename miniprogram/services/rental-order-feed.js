const api = require('./trading');
const readWindow = require('./read-list-window');
const { displayMinute } = require('./display-time');

const endpoint = '/api/me/rental-order-feed';
const shortcuts = [
  { code: 'pending_payment', label: '待付款', icon: 'wallet' },
  { code: 'pending_acceptance', label: '待接单', icon: 'clock' },
  { code: 'pending_receipt', label: '待收货', icon: 'box' },
  { code: 'renting', label: '租赁中', icon: 'list' },
  { code: 'returning', label: '归还中', icon: 'return' },
  { code: 'pending_review', label: '待评价', icon: 'review' },
];
const filters = [{ code: 'all', label: '全部' }, ...shortcuts,
  { code: 'completed', label: '已完成' }, { code: 'closed', label: '已关闭' }];
const detailLabels = {
  pending_payment: '待付款', payment_verifying: '付款结果核实中', payment_unavailable: '当前不可继续付款',
  awaiting_formation: '已付款，待生成订单', refund_processing: '整批退款处理中',
  pending_accept: '等待工厂接单', pending_outbound: '待出库', pending_receipt: '待收货核验',
  receipt_checking: '收货核验中', renting: '租赁中', overdue: '逾期未归还',
  return_in_transit: '归还途中', return_checking: '工厂核验中', return_closed: '已验收，待结清',
  pending_review: '待评价', completed: '已完成', closed: '批次已关闭', expired: '批次已过期',
  refunded_closed: '整批退款后关闭', manual_rejected: '工厂拒单', timeout_rejected: '接单超时',
  user_cancelled: '用户取消', cancelled: '订单已取消',
};
const noticeLabels = {
  refund_in_progress: '退款中', refunded: '已有退款', refund_failed: '退款异常',
  overdue: '逾期', claim: '索赔', arbitration: '仲裁',
};
const recordKey = row => row.recordType + ':' + row.id;
function card(row) {
  const batch = row.recordType === 'checkout_batch';
  const canPay = batch && row.actions.includes('pay');
  const canReview = !batch && row.actions.includes('submit_review');
  const detailUrl = (batch ? '/pages/payment/index?id=' : '/pages/orders/detail?id=') + row.id;
  return {
    ...row, key: recordKey(row), batch, detailUrl,
    progress: detailLabels[row.stageDetail], notices: row.labels.map(label => noticeLabels[label]),
    amount: api.money(row.amountFen), createdMinute: displayMinute(row.createdAt),
    actionLabel: canPay ? '去付款' : canReview ? '去评价'
      : row.actions.includes('view_detail') ? (row.stage === 'processing' ? '查看进度' : '查看详情') : '',
    primary: canReview || canPay,
    actionUrl: canReview ? '/pages/reviews/detail?type=rental_order&id=' + row.id : detailUrl,
  };
}
async function read(path, last, previous, current) {
  const result = await readWindow(previous ? last : 1, last,
    page => api.get(path + '&page=' + page), current, recordKey);
  if (!result || !current()) return null;
  const known = new Set((previous || []).map(row => row.key));
  const added = result.items.filter(row => !known.has(recordKey(row))).map(card);
  const items = (previous || []).concat(added);
  return { ...result, items, exhausted: result.exhausted || items.length >= Number(result.total) };
}
module.exports = { endpoint, shortcuts, filters, read };
