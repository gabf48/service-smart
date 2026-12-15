import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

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

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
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

    // Store in Supabase (contacts table)
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
        },
      }
    );

    const { error } = await supabase.from("contacts").insert({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone?.trim() || null,
      subject: subject.trim(),
      message: message.trim(),
      status: "new",
    });

    if (error) {
      console.error("Supabase insert error:", error);
      return NextResponse.json(
        { message: "Eroare la salvare. Încearcă din nou." },
        { status: 500 }
      );
    }

    // TODO: Optionally send notification email to admin
    // await sendNotificationEmail({ name, email, subject, message });

    return NextResponse.json({ message: "Mesaj trimis cu succes" });
  } catch (err) {
    console.error("Contact API error:", err);
    return NextResponse.json(
      { message: "Eroare server. Încearcă din nou mai târziu." },
      { status: 500 }
    );
  }
}