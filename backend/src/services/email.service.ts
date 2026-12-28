import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env";

export interface EmailSendResult {
  sent: boolean;
  messageId?: string;
  reason?: string;
}

function isSmtpConfigured(): boolean {
  return Boolean(env.EMAIL_HOST && env.EMAIL_PORT && env.EMAIL_USER && env.EMAIL_PASSWORD);
}

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!isSmtpConfigured()) return null;
  if (cachedTransporter) return cachedTransporter;

  cachedTransporter = nodemailer.createTransport({
    host: env.EMAIL_HOST,
    port: env.EMAIL_PORT,
    secure: env.EMAIL_SECURE || env.EMAIL_PORT === 465,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 10_000,
    auth: {
      user: env.EMAIL_USER,
      pass: env.EMAIL_PASSWORD,
    },
  });

  return cachedTransporter;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderBrandedLayout(options: {
  preheader: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const ctaBlock =
    options.ctaLabel && options.ctaUrl
      ? `<div style="margin:28px 0;">
          <a href="${escapeHtml(options.ctaUrl)}" style="display:inline-block;background:#4338CA;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;">
            ${escapeHtml(options.ctaLabel)}
          </a>
        </div>
        <p style="margin:0 0 16px;font-size:12px;color:#64748B;line-height:1.5;word-break:break-all;">
          If the button does not work, copy and paste this link into your browser:<br />
          <a href="${escapeHtml(options.ctaUrl)}" style="color:#4338CA;">${escapeHtml(options.ctaUrl)}</a>
        </p>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(options.heading)}</title>
</head>
<body style="margin:0;padding:0;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(options.preheader)}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #E2E8F0;background:#FFFFFF;">
              <span style="display:inline-block;background:#4338CA;color:#FFFFFF;font-weight:700;font-size:14px;width:28px;height:28px;line-height:28px;text-align:center;border-radius:6px;margin-right:10px;vertical-align:middle;">P</span>
              <span style="font-size:16px;font-weight:700;letter-spacing:0.06em;color:#0F172A;vertical-align:middle;">PREPORA</span>
              <div style="font-size:11px;color:#64748B;margin-top:4px;">Prepare. Perform. Progress.</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 14px;font-size:20px;font-weight:700;color:#0F172A;">${escapeHtml(options.heading)}</h1>
              ${options.bodyHtml}
              ${ctaBlock}
              <p style="margin:24px 0 0;font-size:12px;color:#64748B;line-height:1.5;">
                ${escapeHtml(options.footerNote ?? "If you did not initiate this request, you can safely ignore this message or review your account security settings.")}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;">
              © ${new Date().getFullYear()} PREPORA · AI-Powered Interview &amp; Placement Preparation Platform
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const transporter = getTransporter();
  if (!transporter) {
    console.warn(
      `[EMAIL] SMTP is not configured. Email to '${options.to}' (${options.subject}) was not sent.`
    );
    return { sent: false, reason: "smtp_not_configured" };
  }

  try {
    const info = await transporter.sendMail({
      from: env.EMAIL_FROM,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown SMTP error";
    console.error(`[EMAIL] Failed to send email to '${options.to}': ${message}`);
    return { sent: false, reason: message };
  }
}

export async function sendVerificationEmail(params: {
  to: string;
  fullName: string;
  verificationUrl: string;
  expiresInHours: number;
}): Promise<EmailSendResult> {
  const safeName = escapeHtml(params.fullName);
  const html = renderBrandedLayout({
    preheader: "Verify your PREPORA email address to activate full access.",
    heading: "Verify your email address",
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.6;">Hi ${safeName},</p>
      <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.6;">
        Welcome to <strong>PREPORA</strong>. Please confirm your email address to verify your account and unlock full access to the platform.
      </p>
      <p style="margin:0;font-size:13px;color:#64748B;line-height:1.5;">
        This verification link expires in <strong>${params.expiresInHours} hour${params.expiresInHours === 1 ? "" : "s"}</strong> and can only be used once.
      </p>
    `,
    ctaLabel: "Verify Email Address",
    ctaUrl: params.verificationUrl,
  });

  const text = `Hi ${params.fullName},\n\nWelcome to PREPORA. Verify your email address using the link below (expires in ${params.expiresInHours} hours):\n${params.verificationUrl}\n\nIf you did not create this account, please ignore this email.`;

  return sendEmail({
    to: params.to,
    subject: "Verify your PREPORA account",
    html,
    text,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  fullName: string;
  resetUrl: string;
  expiresInMinutes: number;
}): Promise<EmailSendResult> {
  const safeName = escapeHtml(params.fullName);
  const html = renderBrandedLayout({
    preheader: "Reset your PREPORA account password.",
    heading: "Reset your password",
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.6;">Hi ${safeName},</p>
      <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.6;">
        We received a request to reset the password for your <strong>PREPORA</strong> account. Use the button below to choose a new password.
      </p>
      <p style="margin:0;font-size:13px;color:#64748B;line-height:1.5;">
        This link expires in <strong>${params.expiresInMinutes} minutes</strong> and will invalidate all active sessions once your password is updated.
      </p>
    `,
    ctaLabel: "Reset Password",
    ctaUrl: params.resetUrl,
    footerNote:
      "If you did not request a password reset, no changes were made to your account. We recommend reviewing your account security page.",
  });

  const text = `Hi ${params.fullName},\n\nReset your PREPORA password using the link below (expires in ${params.expiresInMinutes} minutes):\n${params.resetUrl}\n\nIf you did not request this, you can safely ignore this email.`;

  return sendEmail({
    to: params.to,
    subject: "PREPORA password reset request",
    html,
    text,
  });
}

export async function sendSecurityAlertEmail(params: {
  to: string;
  fullName: string;
  title: string;
  message: string;
  securityUrl: string;
  details?: Array<{ label: string; value: string }>;
}): Promise<EmailSendResult> {
  const safeName = escapeHtml(params.fullName);
  const detailRows =
    params.details && params.details.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:12px 16px;">
          ${params.details
            .map(
              (item) => `<tr>
                <td style="padding:4px 0;font-size:12px;color:#64748B;width:120px;">${escapeHtml(item.label)}</td>
                <td style="padding:4px 0;font-size:12px;color:#0F172A;font-weight:600;">${escapeHtml(item.value)}</td>
              </tr>`
            )
            .join("")}
        </table>`
      : "";

  const html = renderBrandedLayout({
    preheader: params.title,
    heading: params.title,
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.6;">Hi ${safeName},</p>
      <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.6;">${escapeHtml(params.message)}</p>
      ${detailRows}
    `,
    ctaLabel: "Review Account Security",
    ctaUrl: params.securityUrl,
    footerNote:
      "If you recognize this activity, no action is required. If not, change your password immediately and terminate unfamiliar sessions.",
  });

  const detailText = params.details?.map((d) => `${d.label}: ${d.value}`).join("\n") ?? "";
  const text = `Hi ${params.fullName},\n\n${params.title}\n${params.message}\n\n${detailText}\n\nReview security: ${params.securityUrl}`;

  return sendEmail({
    to: params.to,
    subject: `PREPORA Security Alert: ${params.title}`,
    html,
    text,
  });
}
