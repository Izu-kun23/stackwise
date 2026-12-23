import nodemailer from "nodemailer";
import { env } from "../env";

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;
export const mailEnabled = !!transport;

export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  if (!transport) return;
  await transport.sendMail({ from: env.MAIL_FROM, to, subject, text });
}
