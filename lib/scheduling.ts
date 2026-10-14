// Riyadh is UTC+03:00, with no daylight-saving transitions.
export function toRiyadhInput(value: unknown) { const time = Date.parse(String(value || "")); return Number.isFinite(time) ? new Date(time + 3 * 60 * 60_000).toISOString().slice(0, 16) : ""; }
export function fromRiyadhInput(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("Choose a valid Riyadh date and time.");
  const result = new Date(`${value}:00+03:00`);
  if (!Number.isFinite(result.getTime()) || toRiyadhInput(result.toISOString()) !== value) throw new Error("Choose a valid Riyadh date and time.");
  return result.toISOString();
}
