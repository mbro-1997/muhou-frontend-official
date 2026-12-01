export async function simulationEnabled() {
  if (!import.meta.env.DEV && !["127.0.0.1","localhost"].includes(location.hostname)) return false;
  try {
    const response = await fetch("/api/public/simulation/mode", { cache: "no-store" });
    return response.ok && (await response.json()).data?.mode === "test";
  } catch { return false; }
}
export interface Application {
  id: number; requestNo: string; factoryName: string | null; state: string;
  reason: string | null; sharingReady: boolean | number;
}
export function simulationResponse(path: string, status: number, value: any) {
  if (!value || typeof value.traceId !== "string") return false;
  if (status !== 200) return typeof value.reasonCode === "string" && value.data === null;
  if (value.code !== "OK") return false;
  if (path.split("?")[0] === "/api/admin/simulation/applications")
    return Array.isArray(value.data) && value.data.every((row: Application) =>
      Number.isSafeInteger(row.id) && typeof row.requestNo === "string" && typeof row.state === "string");
  return path === "/api/admin/simulation/decision" && value.data?.accepted === true;
}
