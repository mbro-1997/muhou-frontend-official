type Precision = "minute" | "second";

function clock(precision: Precision) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: precision === "second" ? "2-digit" : undefined,
    hourCycle: "h23",
  });
}
const clocks = { minute: clock("minute"), second: clock("second") };
export function formatDateTime(value: string | null | undefined, precision: Precision = "minute") {
  if (!value) return "—";
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? clocks[precision].format(timestamp) : "—";
}

const wholeYuan = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 });
const fractionalYuan = new Intl.NumberFormat("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatYuan(value: number | string | null | undefined, unit: "fen" | "yuan" = "fen") {
  if (typeof value === "string" && unit === "fen") {
    if (!/^-?\d+$/.test(value)) return "—";
    const fen = BigInt(value);
    const magnitude = fen < 0n ? -fen : fen;
    const cents = magnitude % 100n;
    return (fen < 0n ? "-" : "") + wholeYuan.format(magnitude / 100n) +
      (cents ? "." + String(cents).padStart(2, "0") : "");
  }
  if (value == null || value === "" || !Number.isFinite(Number(value))) return "—";
  const amount = unit === "fen" ? Number(value) / 100 : Number(value);
  return (Number.isInteger(amount) ? wholeYuan : fractionalYuan).format(amount);
}

const uuid = /^(.*?)([0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;
export function shortCode(value: string | null | undefined) {
  return value ? value.replace(uuid, (_, prefix: string, id: string) =>
    prefix + id.slice(0, 4) + "…" + id.slice(-4)) : "—";
}


// 动态字段仍保留业务文案，仅格式化确认为时间或编号的值。
export function formatField(value: string) {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) return formatDateTime(value);
  return shortCode(value);
}
