/**
 * Modular Transactional Email Service (Resend REST API + safe local console fallback)
 * Supports 3 dedicated sender channels:
 * - noreply: Automated alerts, OTPs, password resets, fee receipts, attendance notices
 * - support: Helpdesk tickets, onboarding welcome emails, account/billing support
 * - contact: Sales inquiries, demo bookings, institutional partnerships
 */
import { fetchWithTimeout } from "./timeout";
import { logError, logInfo } from "./logger";
import { withCircuitBreaker } from "./circuit-breaker";
import { escapeHtml } from "./security";

export type EmailChannel = "noreply" | "support" | "contact";

export function getRootMailDomain(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_DOMAIN ??
    process.env.ROOT_DOMAIN ??
    "campuscore.website";
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .split(":")[0]
    .toLowerCase();
  return cleaned && cleaned !== "localhost" ? cleaned : "campuscore.website";
}

export function getSenderAddress(channel: EmailChannel = "noreply"): string {
  const domain = getRootMailDomain();
  if (channel === "support") {
    return process.env.EMAIL_FROM_SUPPORT?.trim() || `CampusCore Support <support@${domain}>`;
  }
  if (channel === "contact") {
    return process.env.EMAIL_FROM_CONTACT?.trim() || `CampusCore Team <contact@${domain}>`;
  }
  return (
    process.env.EMAIL_FROM_NOREPLY?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    `CampusCore <noreply@${domain}>`
  );
}

interface SendMailParams {
  to: string;
  subject: string;
  html: string;
  channel?: EmailChannel;
  from?: string;
  replyTo?: string;
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  return `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f8fafc; padding:24px;">
    <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; overflow:hidden;">
      <div style="background:#0f172a; color:#ffffff; padding:18px 24px;">
        <h2 style="margin:0; font-size:16px;">CampusCore ERP</h2>
        <p style="margin:4px 0 0; font-size:12px; color:#94a3b8;">${escapeHtml(title)}</p>
      </div>
      <div style="padding:24px; color:#1e293b; font-size:14px; line-height:1.6;">
        ${bodyHtml}
      </div>
      <div style="background:#f1f5f9; padding:12px 24px; font-size:11px; color:#64748b; text-align:center;">
        Automated notification from CampusCore Cloud Platform
      </div>
    </div>
  </div>`;
}

export async function sendEmail({
  to,
  subject,
  html,
  channel = "noreply",
  from,
  replyTo,
}: SendMailParams): Promise<{ ok: boolean; skipped?: boolean }> {
  const apiKey = process.env.RESEND_API_KEY;
  const resolvedFrom = from ?? getSenderAddress(channel);
  const domain = getRootMailDomain();
  const resolvedReplyTo =
    replyTo ??
    (channel === "support"
      ? `support@${domain}`
      : channel === "contact"
        ? `contact@${domain}`
        : undefined);

  if (!apiKey) {
    logInfo({ event: "mail_mock", meta: { from: resolvedFrom, to, subject, channel } });
    return { ok: true, skipped: true };
  }

  try {
    return await withCircuitBreaker(
      "resend_email",
      async () => {
        const res = await fetchWithTimeout("https://api.resend.com/emails", {
          method: "POST",
          timeoutMs: 10_000,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            from: resolvedFrom,
            to: [to],
            subject,
            html,
            ...(resolvedReplyTo ? { reply_to: resolvedReplyTo } : {}),
          }),
        });
        if (!res.ok) {
          const text = (await res.text()).slice(0, 300);
          logError({ event: "mail_api_error", status: res.status, error: text });
          if (res.status >= 500) {
            throw new Error(`Resend HTTP ${res.status}`);
          }
          return { ok: false };
        }
        return { ok: true };
      },
      () => ({ ok: false })
    );
  } catch (err) {
    logError({ event: "mail_exception", error: err instanceof Error ? err.message : String(err) });
    return { ok: false };
  }
}

export async function sendPasswordResetLinkEmail(params: {
  to: string;
  name: string;
  resetUrl: string;
}) {
  const safeName = escapeHtml(params.name);
  const safeUrl = escapeHtml(params.resetUrl);
  const html = wrapEmailLayout(
    "Password Reset Request",
    `<p>Hello <strong>${safeName}</strong>,</p>
     <p>We received a request to reset your CampusCore password. Click the button below to set a new password (valid for 1 hour):</p>
     <p style="margin:20px 0;">
       <a href="${safeUrl}" style="display:inline-block; background:#dc2626; color:#ffffff; padding:11px 20px; border-radius:8px; text-decoration:none; font-weight:600;">
         Reset Password
       </a>
     </p>
     <p style="font-size:12px; color:#64748b;">If you did not request this, you can safely ignore this email.</p>`
  );
  return sendEmail({
    channel: "noreply",
    to: params.to,
    subject: "Reset Your CampusCore Password",
    html,
  });
}

export async function sendSupportTicketEmail(params: {
  to: string;
  name: string;
  ticketRef: string;
  subject: string;
}) {
  const safeName = escapeHtml(params.name);
  const safeRef = escapeHtml(params.ticketRef);
  const safeSubject = escapeHtml(params.subject);
  const html = wrapEmailLayout(
    "Support Request Received",
    `<p>Hello <strong>${safeName}</strong>,</p>
     <p>Thank you for contacting CampusCore Support. Your request has been logged with reference <strong>${safeRef}</strong>.</p>
     <p><strong>Subject:</strong> ${safeSubject}</p>
     <p>Our onboarding &amp; engineering team will respond shortly. You can reply directly to this email if you need to add screenshots or details.</p>`
  );
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: `[${params.ticketRef}] Support Request Received`,
    html,
  });
}

export async function sendAbsentAlertEmail(params: {
  parentEmail: string;
  parentName: string;
  studentName: string;
  schoolName: string;
  date: string;
  schoolEmail?: string;
}) {
  const html = wrapEmailLayout(
    `${params.schoolName} — Attendance Alert`,
    `<p>Dear <strong>${escapeHtml(params.parentName)}</strong>,</p>
     <p>This is to inform you that your ward <strong>${escapeHtml(params.studentName)}</strong> was marked <strong style="color:#dc2626;">ABSENT</strong> on <strong>${escapeHtml(params.date)}</strong>.</p>
     <p>If this was planned, please submit a leave note via the Parent Portal.</p>`
  );
  return sendEmail({
    channel: "noreply",
    replyTo: params.schoolEmail,
    to: params.parentEmail,
    subject: `Attendance Alert: ${params.studentName} marked Absent (${params.date})`,
    html,
  });
}

export async function sendFeeReceiptEmail(params: {
  parentEmail: string;
  studentName: string;
  schoolName: string;
  receiptNumber: string;
  amount: number;
  title: string;
  paymentMethod: string;
  schoolEmail?: string;
}) {
  const html = wrapEmailLayout(
    `${params.schoolName} — Fee Payment Confirmation`,
    `<p>Payment received successfully for <strong>${escapeHtml(params.studentName)}</strong>.</p>
     <table style="width:100%; border-collapse:collapse; margin:12px 0; font-size:13px;">
       <tr><td style="padding:6px 0; color:#64748b;">Receipt No:</td><td style="font-weight:bold;">${escapeHtml(params.receiptNumber)}</td></tr>
       <tr><td style="padding:6px 0; color:#64748b;">Particulars:</td><td>${escapeHtml(params.title)}</td></tr>
       <tr><td style="padding:6px 0; color:#64748b;">Amount Paid:</td><td style="font-weight:bold; color:#059669;">₹${params.amount.toLocaleString("en-IN")}</td></tr>
       <tr><td style="padding:6px 0; color:#64748b;">Payment Mode:</td><td>${escapeHtml(params.paymentMethod)}</td></tr>
     </table>
     <p>You can download the official PDF receipt anytime from your Parent Portal.</p>`
  );
  return sendEmail({
    channel: "noreply",
    replyTo: params.schoolEmail,
    to: params.parentEmail,
    subject: `Fee Receipt ${params.receiptNumber} — ${params.schoolName}`,
    html,
  });
}

export async function sendDemoLeadEmails(params: {
  schoolName: string;
  contactName: string;
  email: string;
  phone: string;
  city: string;
  board: string;
  studentCount: number;
}) {
  const domain = getRootMailDomain();
  const isSyntheticLeadEmail = params.email.endsWith(`@lead.${domain}`) || params.email.endsWith("@lead.campuscore.website");

  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL ?? `superadmin@${domain}`;
  const tasks: Array<Promise<{ ok: boolean; skipped?: boolean }>> = [];

  if (!isSyntheticLeadEmail) {
    tasks.push(
      sendEmail({
        channel: "contact",
        to: params.email,
        subject: `Demo Request Confirmed — ${params.schoolName}`,
        html: wrapEmailLayout(
          "Demo Request Received",
          `<p>Hi <strong>${escapeHtml(params.contactName)}</strong>,</p>
         <p>Thank you for requesting a CampusCore demo for <strong>${escapeHtml(params.schoolName)}</strong> (${escapeHtml(params.city)}).</p>
         <p>Our Solutions Specialist will contact you on <strong>${escapeHtml(params.phone)}</strong> within 2 business hours. Simply reply to this email if you would like to share your preferred slot or questions.</p>`
        ),
      })
    );
  }

  tasks.push(
    sendEmail({
      channel: "noreply",
      replyTo: !isSyntheticLeadEmail ? params.email : undefined,
      to: superAdminEmail,
      subject: `New Demo Lead: ${params.schoolName} (${params.studentCount} students)`,
      html: wrapEmailLayout(
        "New Inbound SaaS Lead",
        `<p><strong>School:</strong> ${escapeHtml(params.schoolName)} (${escapeHtml(params.board)}, ${escapeHtml(params.city)})</p>
       <p><strong>Contact:</strong> ${escapeHtml(params.contactName)} · ${escapeHtml(params.phone)} · ${escapeHtml(params.email)}</p>
       <p><strong>Strength:</strong> ${params.studentCount} students</p>`
      ),
    })
  );

  const results = await Promise.all(tasks);
  return results[results.length - 1];
}

export async function sendTenantWelcomeEmail(params: {
  adminEmail: string;
  adminName: string;
  schoolName: string;
  subdomainUrl: string;
  tempPassword?: string;
}) {
  const passwordLine = params.tempPassword
    ? `<br/><strong>Temporary Password:</strong> ${escapeHtml(params.tempPassword)}<br/><em>You must change this temporary password at first login.</em>`
    : "";
  return sendEmail({
    channel: "support",
    to: params.adminEmail,
    subject: `Welcome to CampusCore — ${params.schoolName} Portal Ready`,
    html: wrapEmailLayout(
      "School Tenant Provisioned",
      `<p>Dear <strong>${escapeHtml(params.adminName)}</strong>,</p>
       <p>Your school portal for <strong>${escapeHtml(params.schoolName)}</strong> is now live!</p>
       <p><strong>Portal URL:</strong> ${escapeHtml(params.subdomainUrl)}<br/>
       <strong>Admin Email:</strong> ${escapeHtml(params.adminEmail)}${passwordLine}</p>
       <p>Please sign in and update your password &amp; school branding in Settings. Need onboarding help? Reply directly to this email to reach CampusCore Support.</p>`
    ),
  });
}

export async function sendAccountWelcomeEmail(params: {
  to: string;
  name: string;
  schoolName: string;
  roleLabel: string;
  loginUrl?: string;
  tempPassword?: string;
}) {
  const portalLine = params.loginUrl
    ? `<strong>Portal URL:</strong> ${escapeHtml(params.loginUrl)}<br/>`
    : "";
  const passwordLine = params.tempPassword
    ? `<br/><strong>Temporary Password:</strong> ${escapeHtml(params.tempPassword)}<br/><em>You must change this temporary password at first login.</em>`
    : "";
  return sendEmail({
    channel: "noreply",
    to: params.to,
    subject: `Welcome to ${params.schoolName} — Your CampusCore Account`,
    html: wrapEmailLayout(
      `${params.schoolName} — Account Ready`,
      `<p>Hello <strong>${escapeHtml(params.name)}</strong>,</p>
       <p>Your <strong>${escapeHtml(params.roleLabel)}</strong> account for <strong>${escapeHtml(params.schoolName)}</strong> has been created.</p>
       <p>${portalLine}<strong>Login Email:</strong> ${escapeHtml(params.to)}${passwordLine}</p>
       <p>If you did not expect this account, please contact your school administrator.</p>`
    ),
  });
}
