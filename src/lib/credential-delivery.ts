import { CredentialDeliveryMode, DeliveryChannel, DeliveryStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { sendAccountWelcomeEmail } from "./mail";
import { sendWhatsAppMessage } from "./whatsapp";

export interface ChannelOutcome {
  channel: DeliveryChannel;
  status: DeliveryStatus;
  errorReason: string | null;
}

export interface CredentialDeliveryReport {
  mode: CredentialDeliveryMode;
  email: ChannelOutcome | null;
  whatsapp: ChannelOutcome | null;
}

function formatWhatsAppDigits(rawPhone: string): string {
  const digits = rawPhone.replace(/[^0-9]/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

/**
 * Dispatches temporary onboarding credentials strictly over the channels authorized
 * by Super Admin for this school (EMAIL, WHATSAPP, or BOTH) and persists non-secret
 * delivery status logs so admins can review separate Failed Email and Failed WhatsApp reports.
 */
export async function deliverAccountCredentials(params: {
  schoolId: string;
  schoolName: string;
  loginUrl?: string;
  credentialDeliveryMode: CredentialDeliveryMode;
  recipientName: string;
  email?: string | null;
  phone?: string | null;
  roleLabel: string;
  tempPassword: string;
  studentId?: string | null;
  userId?: string | null;
  trigger: string;
}): Promise<CredentialDeliveryReport> {
  const mode = params.credentialDeliveryMode ?? CredentialDeliveryMode.EMAIL;
  const shouldEmail = mode === CredentialDeliveryMode.EMAIL || mode === CredentialDeliveryMode.BOTH;
  const shouldWhatsapp =
    mode === CredentialDeliveryMode.WHATSAPP || mode === CredentialDeliveryMode.BOTH;

  let emailOutcome: ChannelOutcome | null = null;
  let whatsappOutcome: ChannelOutcome | null = null;
  const logs: Array<{
    schoolId: string;
    studentId?: string | null;
    userId?: string | null;
    recipientName: string;
    email?: string | null;
    phone?: string | null;
    channel: DeliveryChannel;
    status: DeliveryStatus;
    errorReason?: string | null;
    trigger: string;
  }> = [];

  if (shouldEmail) {
    const cleanEmail = params.email?.trim().toLowerCase() || "";
    if (!cleanEmail) {
      emailOutcome = {
        channel: DeliveryChannel.EMAIL,
        status: DeliveryStatus.FAILED,
        errorReason: "Missing recipient email address.",
      };
    } else {
      try {
        const res = await sendAccountWelcomeEmail({
          to: cleanEmail,
          name: params.recipientName,
          schoolName: params.schoolName,
          roleLabel: params.roleLabel,
          loginUrl: params.loginUrl,
          tempPassword: params.tempPassword,
        });
        if (res.ok && !res.skipped) {
          emailOutcome = {
            channel: DeliveryChannel.EMAIL,
            status: DeliveryStatus.SENT,
            errorReason: null,
          };
        } else if (res.skipped) {
          emailOutcome = {
            channel: DeliveryChannel.EMAIL,
            status: DeliveryStatus.FAILED,
            errorReason: "Email service not configured (RESEND_API_KEY missing).",
          };
        } else {
          emailOutcome = {
            channel: DeliveryChannel.EMAIL,
            status: DeliveryStatus.FAILED,
            errorReason: "Email API rejected or failed to deliver.",
          };
        }
      } catch (err) {
        emailOutcome = {
          channel: DeliveryChannel.EMAIL,
          status: DeliveryStatus.FAILED,
          errorReason: err instanceof Error ? err.message.slice(0, 200) : "Email delivery error.",
        };
      }
    }

    logs.push({
      schoolId: params.schoolId,
      studentId: params.studentId ?? null,
      userId: params.userId ?? null,
      recipientName: params.recipientName,
      email: cleanEmail || null,
      phone: params.phone?.trim() || null,
      channel: DeliveryChannel.EMAIL,
      status: emailOutcome.status,
      errorReason: emailOutcome.errorReason,
      trigger: params.trigger,
    });
  }

  if (shouldWhatsapp) {
    const rawPhone = params.phone?.trim() || "";
    const waDigits = rawPhone ? formatWhatsAppDigits(rawPhone) : "";
    if (!waDigits || waDigits.length < 8) {
      whatsappOutcome = {
        channel: DeliveryChannel.WHATSAPP,
        status: DeliveryStatus.FAILED,
        errorReason: "Missing or invalid WhatsApp phone number.",
      };
    } else {
      const portalInfo = params.loginUrl ? `Portal: ${params.loginUrl}\n` : "";
      const emailLine = params.email ? `Login Email: ${params.email}\n` : "";
      const waText =
        `Welcome to ${params.schoolName} (CampusCore).\n` +
        `Hello ${params.recipientName},\n` +
        `${portalInfo}${emailLine}` +
        `Temporary Password: ${params.tempPassword}\n` +
        `Please change your password on first login.`;

      try {
        const res = await sendWhatsAppMessage({
          toPhone: waDigits,
          templateName: "account_credentials",
          bodyText: waText,
          schoolWhatsappEnabled: true,
        });
        if (res.ok && !res.skipped) {
          whatsappOutcome = {
            channel: DeliveryChannel.WHATSAPP,
            status: DeliveryStatus.SENT,
            errorReason: null,
          };
        } else {
          whatsappOutcome = {
            channel: DeliveryChannel.WHATSAPP,
            status: DeliveryStatus.FAILED,
            errorReason: res.error ?? "WhatsApp delivery failed.",
          };
        }
      } catch (err) {
        whatsappOutcome = {
          channel: DeliveryChannel.WHATSAPP,
          status: DeliveryStatus.FAILED,
          errorReason: err instanceof Error ? err.message.slice(0, 200) : "WhatsApp delivery error.",
        };
      }
    }

    logs.push({
      schoolId: params.schoolId,
      studentId: params.studentId ?? null,
      userId: params.userId ?? null,
      recipientName: params.recipientName,
      email: params.email?.trim() || null,
      phone: rawPhone || null,
      channel: DeliveryChannel.WHATSAPP,
      status: whatsappOutcome.status,
      errorReason: whatsappOutcome.errorReason,
      trigger: params.trigger,
    });
  }

  if (logs.length > 0) {
    try {
      await prisma.credentialDeliveryLog.createMany({ data: logs });
    } catch (logErr) {
      console.error(
        "Non-blocking credential delivery log error:",
        logErr instanceof Error ? logErr.message : "unknown_error"
      );
    }
  }

  return {
    mode,
    email: emailOutcome,
    whatsapp: whatsappOutcome,
  };
}
