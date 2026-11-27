import type { IncomingMessage, ServerResponse } from 'http';
import multer from 'multer';
import { Resend } from 'resend';

export const config = {
  api: {
    bodyParser: false,
  },
};

type UploadedFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

type ApiRequest = IncomingMessage & {
  method?: string;
  body?: Record<string, unknown>;
  file?: UploadedFile;
};

type ApiResponse = ServerResponse & {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
};

const DEFAULT_TARGET_EMAILS = ['sales@eurekaindia.com', 'info@eurekaindia.com'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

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

function parseMultipart(req: ApiRequest, res: ApiResponse): Promise<void> {
  return new Promise((resolve, reject) => {
    upload.single('resume')(req as any, res as any, (err: any) => {
      if (err) reject(err);
      else resolve();
    });
  });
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
    const contentType = String(req.headers['content-type'] || '');
    if (contentType.includes('multipart/form-data') && !req.file) {
      await parseMultipart(req, res);
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const fullName = sanitizeHeaderValue(body.fullName || body.name).slice(0, 120);
    const email = sanitizeHeaderValue(body.email).slice(0, 160);
    const phone = sanitizeHeaderValue(body.phone).slice(0, 40);
    const location = sanitizeHeaderValue(body.location).slice(0, 160);
    const selectedRole = sanitizeHeaderValue(body.selectedRole || 'General Application').slice(0, 160);
    const experience = sanitizeHeaderValue(body.experience).slice(0, 100);
    const noticePeriod = sanitizeHeaderValue(body.noticePeriod).slice(0, 100);
    const currentCtc = sanitizeHeaderValue(body.currentCtc).slice(0, 80);
    const expectedCtc = sanitizeHeaderValue(body.expectedCtc).slice(0, 80);
    const keySkills = sanitizeHeaderValue(body.keySkills).slice(0, 400);
    const coverNote = String(body.coverNote || body.message || '').trim().slice(0, 5000);

    if (!fullName || !email || !isValidEmail(email) || !phone) {
      return res.status(400).json({
        success: false,
        error: 'Please provide your full name, valid email address, and phone number.',
      });
    }

    if (req.file) {
      const allowedExt = /\.(pdf|doc|docx)$/i;
      if (!allowedExt.test(req.file.originalname)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid resume format. Please upload a PDF, DOC, or DOCX file.',
        });
      }
    }

    const targetEmails = getTargetEmails();
    const fromEmail =
      sanitizeHeaderValue(process.env.RESEND_FROM_EMAIL) ||
      'Eureka Doors <onboarding@resend.dev>';

    const subject = `[Eureka Careers] New Application for ${selectedRole} from ${fullName}`;
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
        <div style="background-color: #0b1d33; padding: 20px; text-align: center; color: #ffffff;">
          <h2 style="margin: 0; color: #b38e5d; font-size: 22px;">Eureka Decorative Ply &amp; Doors</h2>
          <p style="margin: 5px 0 0 0; font-size: 13px; color: #d0d0d0;">Careers &amp; Resume Submission</p>
        </div>

        <div style="padding: 24px; color: #333333; line-height: 1.6;">
          <h3 style="margin-top: 0; color: #0b1d33; border-bottom: 2px solid #f0f0f0; padding-bottom: 8px;">
            Candidate Details Received
          </h3>

          <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 20px;">
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; width: 35%; color: #555555;">Applied Position:</td>
              <td style="padding: 8px 0; font-weight: bold; color: #b38e5d;">${escapeHtml(selectedRole)}</td>
            </tr>
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; color: #555555;">Candidate Name:</td>
              <td style="padding: 8px 0;">${escapeHtml(fullName)}</td>
            </tr>
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; color: #555555;">Email Address:</td>
              <td style="padding: 8px 0;"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td>
            </tr>
            <tr style="border-bottom: 1px solid #eeeeee;">
              <td style="padding: 8px 0; font-weight: bold; color: #555555;">Phone Number:</td>
              <td style="padding: 8px 0;"><a href="tel:${escapeHtml(phone)}">${escapeHtml(phone)}</a></td>
            </tr>
            ${
              location
                ? `
              <tr style="border-bottom: 1px solid #eeeeee;">
                <td style="padding: 8px 0; font-weight: bold; color: #555555;">Current Location:</td>
                <td style="padding: 8px 0;">${escapeHtml(location)}</td>
              </tr>
            `
                : ''
            }
            ${
              experience
                ? `
              <tr style="border-bottom: 1px solid #eeeeee;">
                <td style="padding: 8px 0; font-weight: bold; color: #555555;">Work Experience:</td>
                <td style="padding: 8px 0;">${escapeHtml(experience)}</td>
              </tr>
            `
                : ''
            }
            ${
              noticePeriod
                ? `
              <tr style="border-bottom: 1px solid #eeeeee;">
                <td style="padding: 8px 0; font-weight: bold; color: #555555;">Notice Period:</td>
                <td style="padding: 8px 0;">${escapeHtml(noticePeriod)}</td>
              </tr>
            `
                : ''
            }
            ${
              currentCtc || expectedCtc
                ? `
              <tr style="border-bottom: 1px solid #eeeeee;">
                <td style="padding: 8px 0; font-weight: bold; color: #555555;">CTC Details:</td>
                <td style="padding: 8px 0;">Current: ${escapeHtml(currentCtc || 'N/A')} | Expected: ${escapeHtml(expectedCtc || 'N/A')}</td>
              </tr>
            `
                : ''
            }
            ${
              keySkills
                ? `
              <tr style="border-bottom: 1px solid #eeeeee;">
                <td style="padding: 8px 0; font-weight: bold; color: #555555;">Key Skills:</td>
                <td style="padding: 8px 0;">${escapeHtml(keySkills)}</td>
              </tr>
            `
                : ''
            }
          </table>

          ${
            coverNote
              ? `
            <div style="background-color: #f9f9f9; padding: 16px; border-left: 4px solid #b38e5d; margin-top: 16px; border-radius: 4px;">
              <h4 style="margin: 0 0 8px 0; color: #0b1d33;">Cover Note:</h4>
              <p style="margin: 0; white-space: pre-wrap; font-size: 13px; color: #444444;">${escapeHtml(coverNote)}</p>
            </div>
          `
              : ''
          }

          ${
            req.file
              ? `
            <div style="margin-top: 16px; padding: 12px; background-color: #eef7ee; border: 1px solid #c2e5c2; border-radius: 6px; font-size: 13px; color: #1b5e20;">
              <strong>Attached Resume:</strong> ${escapeHtml(req.file.originalname)} (${(req.file.size / 1024).toFixed(1)} KB)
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
      ...(req.file
        ? {
            attachments: [
              {
                filename: sanitizeHeaderValue(req.file.originalname) || 'resume.pdf',
                content: req.file.buffer,
              },
            ],
          }
        : {}),
    });

    if (error) {
      console.error('[Resend Careers API Error]', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to send application via Resend.',
      });
    }

    return res.status(200).json({
      success: true,
      id: data?.id,
      message: 'Career application submitted successfully!',
    });
  } catch (err: any) {
    console.error('[Careers API Error]', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to process career application.',
    });
  }
}
