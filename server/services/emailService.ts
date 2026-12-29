import nodemailer from 'nodemailer';

export interface EmailSendResult {
  delivered: boolean;
  channel: 'resend' | 'smtp' | 'preview';
  previewOtp?: string;
}

export function isEmailServiceConfigured(): boolean {
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  const hasSmtp = Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim(),
  );
  return hasResend || hasSmtp;
}

export async function sendOtpEmail(params: {
  to: string;
  otp: string;
  purpose: 'signup' | 'reset';
}): Promise<EmailSendResult> {
  const subject =
    params.purpose === 'signup'
      ? 'Verify your Data Explorer 2.0 account'
      : 'Reset your Data Explorer 2.0 password';

  const textBody =
    params.purpose === 'signup'
      ? `Your AI Natural-Language Data Explorer 2.0 verification code is: ${params.otp}. This code expires in 10 minutes.`
      : `Your AI Natural-Language Data Explorer 2.0 password reset code is: ${params.otp}. This single-use code expires in 10 minutes.`;

  const fromAddress =
    process.env.EMAIL_FROM?.trim() || 'Data Explorer 2.0 <no-reply@dataexplorer.local>';

  // 1. Resend HTTP API
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject,
        text: textBody,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Email provider error (${resp.status}): ${errText}`);
    }

    return { delivered: true, channel: 'resend' };
  }

  // 2. Nodemailer SMTP
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (smtpHost && smtpUser && smtpPass) {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port,
      secure: port === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from: fromAddress,
      to: params.to,
      subject,
      text: textBody,
    });

    return { delivered: true, channel: 'smtp' };
  }

  // 3. Unconfigured preview fallback (never log secrets; only expose dev preview OTP when not in production)
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    throw new Error('Email delivery service is not configured on the server.');
  }

  return {
    delivered: false,
    channel: 'preview',
    previewOtp: params.otp,
  };
}
