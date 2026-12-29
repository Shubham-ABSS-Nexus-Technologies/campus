/**
 * Meta WhatsApp Cloud API Notification Client + [WHATSAPP_MOCK] Fallback
 */
import { fetchWithTimeout } from "./timeout";
import { logError, logInfo } from "./logger";
import { withCircuitBreaker } from "./circuit-breaker";

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

export async function sendWhatsAppMessage(params: {
  toPhone: string;
  templateName: string;
  bodyText: string;
  schoolWhatsappEnabled?: boolean;
}): Promise<void> {
  if (params.schoolWhatsappEnabled === false) {
    return;
  }

  const token = process.env.WHATSAPP_API_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const cleanPhone = params.toPhone.replace(/[^0-9]/g, "");

  if (!token || !phoneId) {
    logInfo({
      event: "whatsapp_mock",
      meta: { to: cleanPhone, templateName: params.templateName },
    });
    return;
  }

  try {
    await withCircuitBreaker(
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
        }
      },
      () => undefined
    );
  } catch (err) {
    logError({ event: "whatsapp_exception", error: err instanceof Error ? err.message : String(err) });
  }
}
