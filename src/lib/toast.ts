export type TopToastType = "success" | "error" | "info";

export interface TopToastDetail {
  type: TopToastType;
  message: string;
  durationMs?: number;
}

export const TOP_TOAST_EVENT = "campuscore:top-toast";

let lastManualToastTimestamp = 0;

export function getLastManualToastAt(): number {
  return lastManualToastTimestamp;
}

export function showTopToast(
  type: TopToastType,
  message: string,
  durationMs?: number
): void {
  if (typeof window === "undefined" || !message?.trim()) return;
  lastManualToastTimestamp = Date.now();
  window.dispatchEvent(
    new CustomEvent<TopToastDetail>(TOP_TOAST_EVENT, {
      detail: {
        type,
        message: message.trim(),
        durationMs: durationMs ?? (type === "error" ? 4500 : 4000),
      },
    })
  );
}

export const topToast = {
  success: (message: string, durationMs = 4000) => showTopToast("success", message, durationMs),
  error: (message: string, durationMs = 4500) => showTopToast("error", message, durationMs),
  info: (message: string, durationMs = 4000) => showTopToast("info", message, durationMs),
};
