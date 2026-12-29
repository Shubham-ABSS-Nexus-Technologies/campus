/**
 * Modular Transactional Email Service (Resend REST API + safe local console fallback)
 */
import { fetchWithTimeout } from "./timeout";
import { logError, logInfo } from "./logger";
import { withCircuitBreaker } from "./circuit-breaker";

interface SendMailParams {
  to: string;
  subject: string;
  html: string;
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  return `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f8fafc; padding:24px;">
    <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; overflow:hidden;">
      <div style="background:#0f172a; color:#ffffff; padding:18px 24px;">
        <h2 style="margin:0; font-size:16px;">CampusCore ERP</h2>
        <p style="margin:4px 0 0; font-size:12px; color:#94a3b8;">${title}</p>
      </div>
      <div style="padding:24px; color:#1e293b; font-size:14px; line-height:1.6;">
        ${bodyHtml}
      </div>
      <div style="background:#f1f5f9; padding:12px 24px; font-size:11px; color:#64748b; text-align:center;">
        Automated notification from CampusCore K-12 Cloud Platform
      </div>
    </div>
  </div>`;
}

export async function sendEmail({
  to,
  subject,
  html,
}: SendMailParams): Promise<{ ok: boolean; skipped?: boolean }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "CampusCore <noreply@campuscore.website>";

  if (!apiKey) {
    logInfo({ event: "mail_mock", meta: { to, subject } });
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
          body: JSON.stringify({ from, to: [to], subject, html }),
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
  const html = wrapEmailLayout(
    "Password Reset Request",
    `<p>Hello <strong>${params.name}</strong>,</p>
     <p>We received a request to reset your CampusCore password. Click the button below to set a new password (valid for 1 hour):</p>
     <p style="margin:20px 0;">
       <a href="${params.resetUrl}" style="display:inline-block; background:#dc2626; color:#ffffff; padding:11px 20px; border-radius:8px; text-decoration:none; font-weight:600;">
         Reset Password
       </a>
     </p>
     <p style="font-size:12px; color:#64748b;">If you did not request this, you can safely ignore this email.</p>`
  );
  return sendEmail({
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
  const html = wrapEmailLayout(
    "Support Request Received",
    `<p>Hello <strong>${params.name}</strong>,</p>
     <p>Thank you for contacting CampusCore Support. Your request has been logged with reference <strong>${params.ticketRef}</strong>.</p>
     <p><strong>Subject:</strong> ${params.subject}</p>
     <p>Our onboarding &amp; engineering team will respond shortly.</p>`
  );
  return sendEmail({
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
}) {
  const html = wrapEmailLayout(
    `${params.schoolName} — Attendance Alert`,
    `<p>Dear <strong>${params.parentName}</strong>,</p>
     <p>This is to inform you that your ward <strong>${params.studentName}</strong> was marked <strong style="color:#dc2626;">ABSENT</strong> on <strong>${params.date}</strong>.</p>
     <p>If this was planned, please submit a leave note via the Parent Portal.</p>`
  );
  await sendEmail({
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
}) {
  const html = wrapEmailLayout(
    `${params.schoolName} — Fee Payment Confirmation`,
    `<p>Payment received successfully for <strong>${params.studentName}</strong>.</p>
     <table style="width:100%; border-collapse:collapse; margin:12px 0; font-size:13px;">
       <tr><td style="padding:6px 0; color:#64748b;">Receipt No:</td><td style="font-weight:bold;">${params.receiptNumber}</td></tr>
       <tr><td style="padding:6px 0; color:#64748b;">Particulars:</td><td>${params.title}</td></tr>
       <tr><td style="padding:6px 0; color:#64748b;">Amount Paid:</td><td style="font-weight:bold; color:#059669;">₹${params.amount.toLocaleString("en-IN")}</td></tr>
       <tr><td style="padding:6px 0; color:#64748b;">Payment Mode:</td><td>${params.paymentMethod}</td></tr>
     </table>
     <p>You can download the official PDF receipt anytime from your Parent Portal.</p>`
  );
  await sendEmail({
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
  if (!params.email.endsWith("@lead.campuscore.website")) {
    await sendEmail({
      to: params.email,
      subject: `Demo Request Confirmed — ${params.schoolName}`,
      html: wrapEmailLayout(
        "Demo Request Received",
        `<p>Hi <strong>${params.contactName}</strong>,</p>
         <p>Thank you for requesting a CampusCore demo for <strong>${params.schoolName}</strong> (${params.city}).</p>
         <p>Our Solutions Specialist will contact you on <strong>${params.phone}</strong> within 2 business hours.</p>`
      ),
    });
  }

  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL ?? "superadmin@campuscore.website";
  await sendEmail({
    to: superAdminEmail,
    subject: `New Demo Lead: ${params.schoolName} (${params.studentCount} students)`,
    html: wrapEmailLayout(
      "New Inbound SaaS Lead",
      `<p><strong>School:</strong> ${params.schoolName} (${params.board}, ${params.city})</p>
       <p><strong>Contact:</strong> ${params.contactName} · ${params.phone} · ${params.email}</p>
       <p><strong>Strength:</strong> ${params.studentCount} students</p>`
    ),
  });
}

export async function sendTenantWelcomeEmail(params: {
  adminEmail: string;
  adminName: string;
  schoolName: string;
  subdomainUrl: string;
  tempPassword?: string;
}) {
  const passwordDisplay = params.tempPassword ?? "Password@123";
  await sendEmail({
    to: params.adminEmail,
    subject: `Welcome to CampusCore — ${params.schoolName} Portal Ready`,
    html: wrapEmailLayout(
      "School Tenant Provisioned",
      `<p>Dear <strong>${params.adminName}</strong>,</p>
       <p>Your school portal for <strong>${params.schoolName}</strong> is now live!</p>
       <p><strong>Portal URL:</strong> ${params.subdomainUrl}<br/>
       <strong>Admin Email:</strong> ${params.adminEmail}<br/>
       <strong>Temporary Password:</strong> ${passwordDisplay}</p>
       <p>Please sign in and update your password &amp; school branding in Settings.</p>`
    ),
  });
}
