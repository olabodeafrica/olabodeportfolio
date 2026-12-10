import nodemailer from 'nodemailer';

// Sends through any SMTP account; defaults are for Gmail (use an App Password, not your login password).
//   SMTP_USER, SMTP_PASS            required
//   SMTP_HOST (smtp.gmail.com), SMTP_PORT (465), SMTP_FROM ("Olabode <you@gmail.com>")  optional
export const mailerConfigured = () => !!process.env.SMTP_USER && !!process.env.SMTP_PASS;

let transport: nodemailer.Transporter | null = null;

export async function sendMail(msg: { to: string; subject: string; text: string; html: string; headers?: Record<string, string> }) {
  const port = Number(process.env.SMTP_PORT) || 465;
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com', port, secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transport.sendMail({ from: process.env.SMTP_FROM || `"Olabode, 2027 Playbook" <${process.env.SMTP_USER}>`, ...msg });
}
