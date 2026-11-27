import type { IncomingMessage, ServerResponse } from 'http';
import { Resend } from 'resend';

type ApiRequest = IncomingMessage & {
  method?: string;
  body?: unknown;
};

type ApiResponse = ServerResponse & {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
};

const DEFAULT_TARGET_EMAILS = ['sales@eurekaindia.com', 'info@eurekaindia.com'];

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeaderValue(value: unknown): string {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getTargetEmails(): string[] {
  const raw = process.env.NOTIFICATION_EMAILS;
  if (!raw) return DEFAULT_TARGET_EMAILS;
  const parsed = raw
    .split(',')
    .map((e) => e.trim())
    .filter((e) => isValidEmail(e));
  return parsed.length > 0 ? parsed : DEFAULT_TARGET_EMAILS;
}

function parseJsonBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return typeof body === 'object' ? (body as Record<string, unknown>) : {};
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'OPTIONS') {
    return res.status(200).json({ ok: true });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      success: false,
      error: 'Email service is not configured. Missing RESEND_API_KEY.',
    });
  }

  try {
    const body = parseJsonBody(req.body);
    const fullName = sanitizeHeaderValue(body.fullName || body.name).slice(0, 120);
    const email = sanitizeHeaderValue(body.email).slice(0, 160);
    const phone = sanitizeHeaderValue(body.phone).slice(0, 40);
    const message = String(body.message || '').trim().slice(0, 5000);

    if (!fullName || !email || !isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid name and email address.',
      });
    }

    const targetEmails = getTargetEmails();
    const fromEmail =
      sanitizeHeaderValue(process.env.RESEND_FROM_EMAIL) ||
      'Eureka Doors <onboarding@resend.dev>';

    const subject = `[Eureka Website] New Quick Contact Inquiry from ${fullName}`;
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
        <div style="background-color: #0b1d33; padding: 20px; text-align: center; color: #ffffff;">
          <h2 style="margin: 0; color: #b38e5d; font-size: 22px;">Eureka Decorative Ply &amp; Doors</h2>
          <p style="margin: 5px 0 0 0; font-size: 13px; color: #d0d0d0;">Quick Contact Inquiry</p>
        </div>

        <div style="padding: 24px; color: #333333; line-height: 1.6;">
          <h3 style="margin-top: 0; color: #0b1d33; border-bottom: 2px solid #f0f0f0; padding-bottom: 8px;">
            Contact Details Received
          </h3>

          <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 20px;">
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; width: 35%; color: #555555;">Submission Type:</td>
              <td style="padding: 8px 0; color: #0b1d33; font-weight: bold;">Quick Contact Inquiry</td>
            </tr>
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; color: #555555;">Name:</td>
              <td style="padding: 8px 0;">${escapeHtml(fullName)}</td>
            </tr>
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; color: #555555;">Email Address:</td>
              <td style="padding: 8px 0;"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td>
            </tr>
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; color: #555555;">Phone Number:</td>
              <td style="padding: 8px 0;">${phone ? `<a href="tel:${escapeHtml(phone)}">${escapeHtml(phone)}</a>` : 'Not provided'}</td>
            </tr>
          </table>

          ${
            message
              ? `
            <div style="background-color: #f9f9f9; padding: 16px; border-left: 4px solid #b38e5d; margin-top: 16px; border-radius: 4px;">
              <h4 style="margin: 0 0 8px 0; color: #0b1d33;">Message:</h4>
              <p style="margin: 0; white-space: pre-wrap; font-size: 13px; color: #444444;">${escapeHtml(message)}</p>
            </div>
          `
              : ''
          }

          <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #eeeeee; font-size: 12px; color: #888888; text-align: center;">
            This notification was generated automatically from the Eureka Doors website.
          </div>
        </div>
      </div>
    `;

    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: targetEmails,
      replyTo: email,
      subject,
      html: htmlContent,
    });

    if (error) {
      console.error('[Resend Contact API Error]', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to send email via Resend.',
      });
    }

    return res.status(200).json({
      success: true,
      id: data?.id,
      message: 'Quick contact message sent successfully!',
    });
  } catch (err: any) {
    console.error('[Contact API Error]', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to process contact form submission.',
    });
  }
}
