const api = require("../../services/props");
function displayNumber(value) { return value == null ? "—" : String(value).replace(/\.00$/, ""); }
Component({
  properties: { revision: Number, compact: Boolean, fields: { type: Object, value: null, observer: "render" } },
  data: { rows: [], groups: [], images: [] },
  methods: {
    render() {
      const f = this.data.fields;
      if (!f) {
        this.setData({ rows: [], groups: [], images: [] });
        return;
      }
      this.setData({
        rows: [
          ["名称", f.propName],
          ["类型", f.typeLabel],
          ["风格", (f.styleLabels || []).join("、")],
          ["尺寸描述", f.sizeDesc],
          [
            "长 × 宽 × 高",
            displayNumber(f.lengthCm) + " × " + displayNumber(f.widthCm) + " × " + displayNumber(f.heightCm) + " cm",
          ],
          ["材质", f.materialDesc],
          ["阻燃", f.fireResistantLabel],
          ["重量", displayNumber(f.weightKg) + " kg"],
          ["运输建议", f.transportSuggestion],
          ["日租金", "¥" + displayNumber(api.money(f.dailyRentPriceFen)) + "/天"],
          ["押金", "¥" + displayNumber(api.money(f.depositAmountFen))],
          ["备注", f.remark || "—"],
          ["包装体积系数", f.packagingFactorBps == null ? "待补充" : String(f.packagingFactorBps / 10000)],
        ].map(([label, value]) => ({ label, value })),
        images: (f.images || []).map(({ locator }) => ({ locator, index: locator.index })),
      });
      const rows = this.data.rows;
      const groups = [
        {title:"基础属性",rows:[rows[0],rows[2],rows[1],rows[6]]},
        {title:"规格参数",rows:[rows[3],rows[4],rows[5],rows[7],rows[12],rows[8]]},
        {title:"租金与押金",rows:rows.slice(9,11)},
        {title:"备注",rows:rows.slice(11,12)},
      ];
      const specifications = [
        { label: "日租金 / 押金", value: rows[9].value + " · 押金 " + rows[10].value },
        rows[3], rows[4],
        { label: "材质 / 重量", value: [rows[5].value, rows[7].value].filter(Boolean).join(" · ") },
        { label: "风格 / 类型", value: [rows[2].value, rows[1].value].filter(Boolean).join(" · ") },
        { label: "阻燃 / 包装系数", value: [rows[6].value, rows[12].value].filter(Boolean).join(" · ") },
        rows[8], rows[11],
      ];
      this.setData({ groups, summaryGroups: [{title:"租金与规格",rows:specifications}] });
    },
  },
});
