import { formatDateTime } from "../../utils/format";

export function displayTime(value?: string | null) {
  return value ? formatDateTime(value) : "";
}
