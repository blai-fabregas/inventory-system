function boolFromEnv(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['true', '1', 'yes', 'y'].includes(String(value).toLowerCase());
}

function parseSenderName(rawName) {
  const trimmed = String(rawName || '').trim();
  if (!trimmed) return 'Lab Inventory System';
  const withoutEmail = trimmed.replace(/<[^>]*>/g, '').trim();
  return withoutEmail || 'Lab Inventory System';
}

function getMailConfig() {
  const rawName = process.env.BREVO_SENDER_NAME || '';
  const emailFromName = rawName.match(/<([^>]+)>/)?.[1]?.trim() || '';

  return {
    apiKey: (process.env.BREVO_API_KEY || '').trim(),
    senderEmail: (process.env.BREVO_SENDER_EMAIL || emailFromName).trim(),
    senderName: parseSenderName(rawName),
    debug: boolFromEnv(process.env.EMAIL_DEBUG, false),
  };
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

  if (!config.apiKey || !config.senderEmail) {
    const err = new Error(
      'Email service is not configured. Set EMAIL_DEBUG=true for testing or configure BREVO_API_KEY and BREVO_SENDER_EMAIL.'
    );
    err.status = 500;
    throw err;
  }

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': config.apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: config.senderName,
          email: config.senderEmail,
        },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Brevo API error (${response.status}): ${errorBody}`);
    }

    return {
      success: true,
      debug: false,
    };
  } catch (error) {
    console.error('Failed to send OTP email via Brevo:', error);

    const err = new Error(
      'Failed to send OTP email via Brevo. Check BREVO_API_KEY and BREVO_SENDER_EMAIL.'
    );
    err.status = 500;
    throw err;
  }
}

module.exports = {
  sendOtpEmail,
};