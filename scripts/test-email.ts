import fs from "node:fs";
import path from "node:path";
import { EmailChannel, getRootMailDomain, getSenderAddress, sendEmail } from "../src/lib/mail";

function loadDotEnvIfNeeded() {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadDotEnvIfNeeded();
  const domain = getRootMailDomain();
  const argTo = process.argv.find((a) => a.startsWith("--to="))?.slice("--to=".length).trim();
  const overrideTo = argTo || process.env.TEST_EMAIL_TO?.trim();

  console.log("=== CampusCore 3-Channel Auto-Mail Smoke Test ===");
  console.log(`Domain: ${domain} | RESEND_API_KEY: ${process.env.RESEND_API_KEY ? "SET" : "NOT SET (mock mode)"}`);

  if (process.env.RESEND_API_KEY) {
    try {
      const domRes = await fetch("https://api.resend.com/domains", {
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
      });
      if (domRes.ok) {
        const json = (await domRes.json()) as {
          data?: Array<{ name: string; status: string }>;
        };
        const match = json.data?.find((d) => d.name === domain);
        console.log(`Resend Domain Status (${domain}): ${match?.status ?? "not_listed"}`);
      } else {
        console.log(`Resend Domain Check HTTP ${domRes.status} (key may be send-only)`);
      }
    } catch (err) {
      console.warn("Domain check failed:", err instanceof Error ? err.message : String(err));
    }
  }

  const cases: Array<{ channel: EmailChannel; to: string; label: string }> = [
    {
      channel: "noreply",
      to: overrideTo || `support@${domain}`,
      label: "Automated System / Password Reset / Fee Alert Test",
    },
    {
      channel: "support",
      to: overrideTo || `support@${domain}`,
      label: "Support & Onboarding Welcome Channel Test",
    },
    {
      channel: "contact",
      to: overrideTo || `contact@${domain}`,
      label: "Sales & Book-Demo Channel Test",
    },
  ];

  let allOk = true;
  for (const item of cases) {
    const from = getSenderAddress(item.channel);
    const res = await sendEmail({
      channel: item.channel,
      to: item.to,
      subject: `[CampusCore Test] ${item.channel.toUpperCase()} Channel Check`,
      html: `<p>Automated email test for channel <strong>${item.channel}</strong>.</p><p><strong>From:</strong> ${from}<br/><strong>To:</strong> ${item.to}<br/><strong>Purpose:</strong> ${item.label}<br/><strong>Timestamp:</strong> ${new Date().toISOString()}</p><p>Reply back to verify inbound routing.</p>`,
    });
    console.log(
      `[${res.ok ? "PASS" : "FAIL"}] ${item.channel.padEnd(7)} | from=${from} -> to=${item.to}${res.skipped ? " (mocked)" : ""}`
    );
    if (!res.ok) allOk = false;
  }

  if (!allOk) {
    process.exitCode = 1;
  }
}

void main();
