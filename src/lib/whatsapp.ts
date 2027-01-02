/**
 * Meta WhatsApp Cloud API Notification Client + [WHATSAPP_MOCK] Fallback
 */
import { fetchWithTimeout } from "./timeout";
import { logError, logInfo } from "./logger";
import { withCircuitBreaker } from "./circuit-breaker";

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

export interface WhatsAppSendResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

export async function sendWhatsAppMessage(params: {
  toPhone: string;
  templateName: string;
  bodyText: string;
  schoolWhatsappEnabled?: boolean;
}): Promise<WhatsAppSendResult> {
  if (params.schoolWhatsappEnabled === false) {
    return { ok: false, skipped: true, error: "WhatsApp alerts are disabled for this school." };
  }

  const token = process.env.WHATSAPP_API_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const cleanPhone = params.toPhone.replace(/[^0-9]/g, "");

  if (cleanPhone.length < 8) {
    return { ok: false, error: "Invalid WhatsApp phone number." };
  }

  if (!token || !phoneId) {
    logInfo({
      event: "whatsapp_mock",
      meta: { to: cleanPhone, templateName: params.templateName },
    });
    return {
      ok: false,
      skipped: true,
      error: "WhatsApp Cloud API is not configured (missing WHATSAPP_API_TOKEN or WHATSAPP_PHONE_NUMBER_ID).",
    };
  }

  try {
    return await withCircuitBreaker(
      "meta_whatsapp",
      async () => {
        const res = await fetchWithTimeout(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
          method: "POST",
          timeoutMs: 8_000,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: cleanPhone,
            type: "text",
            text: { body: params.bodyText },
          }),
        });
        if (!res.ok) {
          const text = (await res.text()).slice(0, 300);
          logError({ event: "whatsapp_api_error", status: res.status, error: text });
          if (res.status >= 500) {
            throw new Error(`WhatsApp HTTP ${res.status}`);
          }
          return { ok: false, error: `WhatsApp API HTTP ${res.status}` };
        }
        return { ok: true };
      },
      () => ({ ok: false, error: "WhatsApp service circuit breaker is open." })
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logError({ event: "whatsapp_exception", error: message });
    return { ok: false, error: message };
  }
}
