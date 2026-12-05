import nodemailer from "nodemailer";
import env from "../config/env.js";

let customTransport = null;
let cachedTransporter = null;

export function setEmailTransportForTesting(fn) {
  customTransport = fn;
}

export function isEmailConfigured() {
  return Boolean(customTransport || (env.smtpHost && env.smtpUser && env.smtpPass));
}

function getTransporter() {
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return cachedTransporter;
}

function escapeHtml(text = "") {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildEmailTemplate({ title, greeting, bodyLines = [], ctaLabel, ctaUrl }) {
  const safeTitle = escapeHtml(title);
  const safeGreeting = escapeHtml(greeting || "Hello,");
  const paragraphs = bodyLines
    .map((line) => `<p style="margin:0 0 12px;color:#334155;font-size:14px;line-height:1.6;">${escapeHtml(line)}</p>`)
    .join("");

  const buttonHtml =
    ctaLabel && ctaUrl
      ? `<p style="margin:20px 0 0;"><a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px;font-weight:600;">${escapeHtml(ctaLabel)}</a></p>`
      : "";

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f6f8fc;font-family:Inter,system-ui,sans-serif;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;">
      <p style="margin:0 0 16px;font-size:12px;font-weight:700;letter-spacing:0.06em;color:#4f46e5;text-transform:uppercase;">ResolveX Support</p>
      <h1 style="margin:0 0 16px;font-size:20px;color:#0f172a;">${safeTitle}</h1>
      <p style="margin:0 0 12px;color:#0f172a;font-size:14px;">${safeGreeting}</p>
      ${paragraphs}
      ${buttonHtml}
      <hr style="margin:24px 0 16px;border:none;border-top:1px solid #e2e8f0;" />
      <p style="margin:0;font-size:12px;color:#94a3b8;">You can manage your email notification preferences anytime in ResolveX.</p>
    </div>
  </body>
</html>`;

  const text = [title, "", greeting || "Hello,", ...bodyLines, ctaUrl ? `\n${ctaLabel}: ${ctaUrl}` : ""]
    .filter(Boolean)
    .join("\n");

  return { html, text };
}

export async function sendEmail({ to, subject, html, text }) {
  if (!to) return { sent: false, reason: "Missing recipient email" };
  if (!isEmailConfigured()) {
    return { sent: false, reason: "SMTP is not configured" };
  }

  try {
    if (customTransport) {
      await customTransport({ from: env.smtpFrom, to, subject, html, text });
      return { sent: true };
    }

    const transporter = getTransporter();
    await transporter.sendMail({ from: env.smtpFrom, to, subject, html, text });
    return { sent: true };
  } catch (error) {
    // Log safely without credentials and never break caller workflows.
    console.warn(`Email delivery failed for ${subject}:`, error.message);
    return { sent: false, reason: error.message };
  }
}

export async function sendInvitationEmail({ to, organizationName, role, inviteUrl }) {
  const { html, text } = buildEmailTemplate({
    title: `You're invited to join ${organizationName}`,
    greeting: "Hello,",
    bodyLines: [
      `You have been invited to join ${organizationName} on ResolveX as a ${role}.`,
      "Use the link below to accept your invitation (valid for 7 days).",
    ],
    ctaLabel: "Accept Invitation",
    ctaUrl: inviteUrl,
  });

  return sendEmail({
    to,
    subject: `Invitation to join ${organizationName} on ResolveX`,
    html,
    text,
  });
}
