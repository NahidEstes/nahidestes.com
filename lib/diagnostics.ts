// Fixed event codes only: never log exceptions, URIs, payloads or PII.
export function diagnostic(event: "AUTH_REQUEST_FAILED" | "DATABASE_UNAVAILABLE" | "CONTENT_READ_FAILED" | "SETTINGS_READ_FAILED" | "CONTACT_SAVE_FAILED" | "ADMIN_REQUEST_FAILED" | "PUBLISH_JOB_FAILED") { console.error(`[nahidestes] ${event}`); }
export class DataUnavailableError extends Error { constructor() { super("Content is temporarily unavailable. Please try again shortly."); } }
export function demoEnabled() { return process.env.DATA_DEMO_MODE === "true"; }
