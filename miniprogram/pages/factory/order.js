const orderPage = require('../../services/trading-order-page')(true);
orderPage.callReceiver = function () {
  const phoneNumber = this.data.detail?.receiver?.phone;
  if (phoneNumber) wx.makePhoneCall({ phoneNumber });
};
require('../../session/page')(orderPage);
