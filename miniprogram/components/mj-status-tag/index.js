const tones = {
  pending: 'warning', renting: 'success', done: 'neutral', alert: 'danger',
  approved: 'success', active: 'success', positive: 'success', verified: 'success',
  rejected: 'danger', restricted: 'danger', attention: 'warning', withdrawn: 'neutral',
  online: 'success', selecting: 'brand', suspended: 'neutral',
};
Component({
  properties: {tone: String, code: String, label: String},
  data: {appearance: 'neutral'},
  observers: {
    'tone, code'(tone, code) {
      this.setData({appearance: tone || tones[code] || 'neutral'});
    },
  },
});
