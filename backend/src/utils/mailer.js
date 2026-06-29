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
    from:
      process.env.SMTP_FROM ||
      (process.env.SMTP_USER
        ? `"Lab Inventory System" <${process.env.SMTP_USER}>`
        : 'Lab Inventory System <no-reply@lab.local>'),
    debug: boolFromEnv(process.env.EMAIL_DEBUG, process.env.NODE_ENV !== 'production'),
  };
}

function createTransporter(config) {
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

    // Prevents OTP request from hanging forever
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000,
  });
}

async function sendOtpEmail({ to, subject, title, otp, reason }) {
  const config = getMailConfig();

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

  const text = `${title}

${reason}

Your OTP code is: ${otp}

This code expires in ${Number(process.env.OTP_EXPIRES_MINUTES || 10)} minutes.`;

  // IMPORTANT:
  // Debug mode must happen BEFORE creating/sending transporter.
  // This prevents Gmail SMTP from hanging during testing.
  if (config.debug) {
    console.log('======================================');
    console.log('EMAIL DEBUG MODE ENABLED');
    console.log(`SUBJECT: ${subject}`);
    console.log(`TO: ${to}`);
    console.log(`OTP CODE: ${otp}`);
    console.log('======================================');
    return {
      success: true,
      debug: true,
      otp,
    };
  }

  const transporter = createTransporter(config);

  if (!transporter) {
    const err = new Error(
      'Email service is not configured. Set EMAIL_DEBUG=true for testing or configure SMTP_USER and SMTP_PASS.'
    );
    err.status = 500;
    throw err;
  }

  try {
    await transporter.sendMail({
      from: config.from,
      to,
      subject,
      text,
      html,
    });

    return {
      success: true,
      debug: false,
    };
  } catch (error) {
    console.error('Failed to send OTP email:', error);

    const err = new Error(
      'Failed to send OTP email. Check SMTP_USER, SMTP_PASS, and Gmail App Password.'
    );
    err.status = 500;
    throw err;
  }
}

module.exports = {
  sendOtpEmail,
};