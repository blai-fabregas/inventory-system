const nodemailer = require('nodemailer');

function boolFromEnv(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['true', '1', 'yes', 'y'].includes(String(value).toLowerCase());
}

function getMailConfig() {
  return {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: boolFromEnv(process.env.SMTP_SECURE, true),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || process.env.SMTP_USER || 'Lab Inventory System <no-reply@lab.local>',
    debug: boolFromEnv(process.env.EMAIL_DEBUG, process.env.NODE_ENV !== 'production'),
  };
}

function createTransporter() {
  const config = getMailConfig();

  if (!config.user || !config.pass) {
    return null;
  }

  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });
}

async function sendOtpEmail({ to, subject, title, otp, reason }) {
  const config = getMailConfig();
  const transporter = createTransporter();

  const html = `
    <div style="font-family:Arial,sans-serif;background:#fff7ed;padding:24px;color:#0f172a;">
      <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #fed7aa;border-radius:20px;padding:24px;">
        <p style="font-size:12px;font-weight:800;letter-spacing:0.22em;color:#ea580c;text-transform:uppercase;margin:0 0 12px;">
          Laboratory Inventory System
        </p>
        <h2 style="margin:0 0 10px;font-size:24px;">${title}</h2>
        <p style="font-size:15px;line-height:1.6;color:#475569;margin:0 0 18px;">
          ${reason}
        </p>
        <div style="font-size:36px;font-weight:900;letter-spacing:0.22em;color:#ea580c;background:#ffedd5;border-radius:16px;padding:16px;text-align:center;">
          ${otp}
        </div>
        <p style="font-size:13px;color:#64748b;margin:18px 0 0;">
          This code expires in ${Number(process.env.OTP_EXPIRES_MINUTES || 10)} minutes. If you did not request this, you can ignore this email.
        </p>
      </div>
    </div>
  `;

  const text = `${title}\n\n${reason}\n\nYour OTP code is: ${otp}\n\nThis code expires in ${Number(process.env.OTP_EXPIRES_MINUTES || 10)} minutes.`;

  if (!transporter) {
    if (config.debug) {
      console.log(`[EMAIL DEBUG] ${subject} for ${to}: ${otp}`);
      return;
    }

    const err = new Error('Email service is not configured. Set SMTP_USER and SMTP_PASS in backend .env.');
    err.status = 500;
    throw err;
  }

  await transporter.sendMail({
    from: config.from,
    to,
    subject,
    text,
    html,
  });
}

module.exports = {
  sendOtpEmail,
};
