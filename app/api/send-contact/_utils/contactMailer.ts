import { Resend } from "resend";
import {
  buildAdminContactEmailHtml,
  buildAutoReplyHtml,
} from "./emailTemplates";

const resend = new Resend(process.env.RESEND_API_KEY);
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://service-smart.ro";

type ContactPayload = {
  name: string;
  email: string;
  phone?: string;
  reason?: string;
  description: string;
  attachments?: string[];
};

// Destinatari ai notificărilor de contact: adresa publică a site-ului plus
// inboxul de lucru al administratorului, pentru ca niciun mesaj să nu se piardă
// dacă unul dintre inboxuri e plin/indisponibil.
const ADMIN_CONTACT_RECIPIENTS = [
  "contact@service-smart.ro",
  "gabf48@gmail.com",
];

export async function sendContactEmails(body: ContactPayload) {
  const { name, email, phone, reason, description, attachments } = body;

  const adminEmail = await resend.emails.send({
    from: "Service Smart <contact@service-smart.ro>",
    to: ADMIN_CONTACT_RECIPIENTS,
    subject: `Contact nou: ${reason || "Fără motiv"}`,
    html: buildAdminContactEmailHtml({
      name,
      email,
      phone,
      reason,
      description,
      attachments,
    }),
  });

  if (adminEmail.error) {
    return { ok: false as const, error: adminEmail.error };
  }

  const autoReply = await resend.emails.send({
    from: "Service Smart <contact@service-smart.ro>",
    to: [email],
    subject: "Am primit solicitarea ta • Service Smart",
    html: buildAutoReplyHtml({
      name,
      email,
      phone,
      reason,
      description,
      siteUrl,
    }),
  });

  if (autoReply.error) {
    console.error("Auto-reply failed:", autoReply.error);
  }

  return { ok: true as const };
}