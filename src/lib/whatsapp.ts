/**
 * Meta WhatsApp Cloud API Notification Client + [WHATSAPP_MOCK] Fallback
 */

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
    console.info(
      `[WHATSAPP_MOCK] To: +${cleanPhone} | Template: ${params.templateName} | Text: ${params.bodyText}`
    );
    return;
  }

  try {
    const res = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
      method: "POST",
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
      console.error("[WHATSAPP_ERROR]", await res.text());
    }
  } catch (err) {
    console.error("[WHATSAPP_EXCEPTION]", err);
  }
}
