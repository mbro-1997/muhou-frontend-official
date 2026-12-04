Component({
  properties: {title: String, description: String, primaryLabel: String, secondaryLabel: String},
  methods: {
    primary() { this.triggerEvent('primary'); },
    secondary() { this.triggerEvent('secondary'); },
  },
});
