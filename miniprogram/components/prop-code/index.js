Component({
  properties: { value: String, label: String },
  methods: {
    copy() { if (this.data.value) wx.setClipboardData({ data: this.data.value }); },
  },
});
