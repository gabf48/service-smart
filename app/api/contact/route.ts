import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);
const ADMIN_EMAIL = process.env.CONTACT_ADMIN_EMAIL || "contact@service-smart.ro";

function getSubjectLabel(subject: string): string {
  const labels: Record<string, string> = {
    reparatie: "🔧 Reparație laptop/PC",
    upgrade: "⬆️ Upgrade (RAM, SSD, etc.)",
    curatenie: "🧹 Curățare + pastă termică",
    diagnostic: "🔍 Diagnostic",
    b2b: "🤝 Colaborare B2B",
    altele: "📋 Altele",
  };
  return labels[subject] || subject;
}

async function sendNotificationEmail({
  name,
  email,
  phone,
  subject,
  message,
}: {
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  message: string;
}) {
  const subjectLabel = getSubjectLabel(subject);
  const phoneHtml = phone ? `<p><strong>Telefon:</strong> ${phone}</p>` : "";

  await resend.emails.send({
    from: "Service Smart Contact <onboarding@resend.dev>",
    to: ADMIN_EMAIL,
    replyTo: email,
    subject: `[Contact] ${subjectLabel} - ${name}`,
    html: `
      <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1f2937;">📩 Mesaj nou de pe site</h2>

        <div style="background: #f9fafb; padding: 20px; border-radius: 8px; margin: 16px 0;">
          <p><strong>Nume:</strong> ${name}</p>
          <p><strong>Email:</strong> ${email}</p>
          ${phoneHtml}
          <p><strong>Subiect:</strong> ${subjectLabel}</p>
        </div>

        <div style="background: #fff; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
          <strong>Mesaj:</strong>
          <div style="white-space: pre-wrap; margin-top: 12px; line-height: 1.6;">${message}</div>
        </div>

        <hr style="margin: 24px 0; border-color: #e5e7eb;">
        <p style="color: #6b7280; font-size: 14px;">
          Răspunde direct la acest email pentru a contacta clientul.
        </p>
      </div>
    `,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, phone, subject, message } = body;

    // Basic validation
    if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
      return NextResponse.json(
        { message: "Toate câmpurile obligatorii trebuie completate" },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\pa@]+$/.test(email)) {
      return NextResponse.json(
        { message: "Email invalid" },
        { status: 400 }
      );
    }

    if (phone?.trim() && !/^\+?[\d\s-]{7,}$/.test(phone.replace(/\s/g, ""))) {
      return NextResponse.json(
        { message: "Număr de telefon invalid" },
        { status: 400 }
      );
    }

    if (message.trim().length < 10) {
      return NextResponse.json(
        { message: "Mesajul trebuie să aibă minim 10 caractere" },
        { status: 400 }
      );
    }

    // Store in Supabase (contacts table) - use service role to bypass RLS for public form
    console.log("Contact API: env check:", {
      url: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
      anonKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      serviceKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      resendKey: !!process.env.RESEND_API_KEY,
    });

    // Create admin client with service role key (bypasses RLS)
    const supabaseAdmin = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        cookies: {
          getAll() { return []; },
        },
      }
    );

    const { error, data } = await supabaseAdmin.from("contacts").insert({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone?.trim() || null,
      subject: subject.trim(),
      message: message.trim(),
      status: "new",
    }).select();

    if (error) {
      console.error("Supabase insert error:", error);
      return NextResponse.json(
        { message: "Eroare la salvare: " + error.message },
        { status: 500 }
      );
    }
    console.log("Contact inserted:", data);

    // Send notification email to admin
    try {
      await sendNotificationEmail({ name, email, phone, subject, message });
    } catch (emailErr) {
      console.error("Email send failed (non-blocking):", emailErr);
      // Don't fail the request if email fails - message is stored in DB
    }

    return NextResponse.json({ message: "Mesaj trimis cu succes" });
  } catch (err) {
    console.error("Contact API error:", err);
    return NextResponse.json(
      { message: "Eroare server. Încearcă din nou mai târziu." },
      { status: 500 }
    );
  }
}