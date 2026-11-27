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
    const company = sanitizeHeaderValue(body.company || body.storeName).slice(0, 160);
    const phone = sanitizeHeaderValue(body.phone).slice(0, 40);
    const email = sanitizeHeaderValue(body.email).slice(0, 160);
    const city = sanitizeHeaderValue(body.city).slice(0, 160);
    const location = sanitizeHeaderValue(body.location || body.address).slice(0, 300);
    const projectType = sanitizeHeaderValue(body.projectType).slice(0, 240);
    const keySkills = sanitizeHeaderValue(body.keySkills).slice(0, 500);
    const expectedCtc = sanitizeHeaderValue(body.expectedCtc).slice(0, 160);
    const message = String(body.message || '').trim().slice(0, 5000);

    if (!fullName || !company || !phone) {
      return res.status(400).json({
        success: false,
        error: 'Please fill in all mandatory fields (Full Name, Store Name, Phone).',
      });
    }

    const targetEmails = getTargetEmails();
    const fromEmail =
      sanitizeHeaderValue(process.env.RESEND_FROM_EMAIL) ||
      'Eureka Doors <onboarding@resend.dev>';

    const subject = `[Eureka Website] New Dealer Application: ${company} (${fullName})`;
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
        <div style="background-color: #0b1d33; padding: 20px; text-align: center; color: #ffffff;">
          <h2 style="margin: 0; color: #b38e5d; font-size: 22px;">Eureka Decorative Ply &amp; Doors</h2>
          <p style="margin: 5px 0 0 0; font-size: 13px; color: #d0d0d0;">Authorised Dealership Application</p>
        </div>

        <div style="padding: 24px; color: #333333; line-height: 1.6;">
          <h3 style="margin-top: 0; color: #0b1d33; border-bottom: 2px solid #f0f0f0; padding-bottom: 8px;">
            Applicant &amp; Store Details
          </h3>

          <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 20px;">
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; width: 35%; color: #555555;">Submission Type:</td>
              <td style="padding: 8px 0; color: #0b1d33; font-weight: bold;">Become a Dealer</td>
            </tr>
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; color: #555555;">Applicant Name:</td>
              <td style="padding: 8px 0;">${escapeHtml(fullName)}</td>
            </tr>
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; color: #555555;">Store / Firm Name:</td>
              <td style="padding: 8px 0; font-weight: bold; color: #b38e5d;">${escapeHtml(company)}</td>
            </tr>
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; color: #555555;">Phone Number:</td>
              <td style="padding: 8px 0;"><a href="tel:${escapeHtml(phone)}">${escapeHtml(phone)}</a></td>
            </tr>
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; color: #555555;">Email Address:</td>
              <td style="padding: 8px 0;">${email ? `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>` : 'Not provided'}</td>
            </tr>
            ${
              city
                ? `
              <tr style="border-bottom: 1px solid #eeeeee;">
                <td style="padding: 8px 0; font-weight: bold; color: #555555;">City / State / Pincode:</td>
                <td style="padding: 8px 0;">${escapeHtml(city)}</td>
              </tr>
            `
                : ''
            }
            ${
              location
                ? `
              <tr style="border-bottom: 1px solid #eeeeee;">
                <td style="padding: 8px 0; font-weight: bold; color: #555555;">Store Address:</td>
                <td style="padding: 8px 0;">${escapeHtml(location)}</td>
              </tr>
            `
                : ''
            }
            ${
              projectType
                ? `
              <tr style="border-bottom: 1px solid #eeeeee;">
                <td style="padding: 8px 0; font-weight: bold; color: #555555;">Business &amp; Store Area:</td>
                <td style="padding: 8px 0;">${escapeHtml(projectType)}</td>
              </tr>
            `
                : ''
            }
            ${
              expectedCtc
                ? `
              <tr style="border-bottom: 1px solid #eeeeee;">
                <td style="padding: 8px 0; font-weight: bold; color: #555555;">Monthly Volume / Scale:</td>
                <td style="padding: 8px 0;">${escapeHtml(expectedCtc)}</td>
              </tr>
            `
                : ''
            }
            ${
              keySkills
                ? `
              <tr style="border-bottom: 1px solid #eeeeee;">
                <td style="padding: 8px 0; font-weight: bold; color: #555555;">Interested Products:</td>
                <td style="padding: 8px 0;">${escapeHtml(keySkills)}</td>
              </tr>
            `
                : ''
            }
          </table>

          ${
            message
              ? `
            <div style="background-color: #f9f9f9; padding: 16px; border-left: 4px solid #b38e5d; margin-top: 16px; border-radius: 4px;">
              <h4 style="margin: 0 0 8px 0; color: #0b1d33;">Additional Details:</h4>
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
      ...(email && isValidEmail(email) ? { replyTo: email } : {}),
      subject,
      html: htmlContent,
    });

    if (error) {
      console.error('[Resend Dealer API Error]', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to send email via Resend.',
      });
    }

    return res.status(200).json({
      success: true,
      id: data?.id,
      message: 'Dealership application submitted successfully!',
    });
  } catch (err: any) {
    console.error('[Dealer API Error]', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to process dealership application.',
    });
  }
}
