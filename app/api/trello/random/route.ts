import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

async function assertAdmin() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  return profile?.role === "admin" ? user : null;
}

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

type TrelloCard = {
  id: string;
  name: string;
  shortUrl: string;
  url: string;
  desc: string;
  dateLastActivity: string | null;
};

export async function POST() {
  try {
    const admin = await assertAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Neautorizat" }, { status: 403 });
    }

    const apiKey = process.env.TRELLO_API_KEY;
    const token = process.env.TRELLO_TOKEN;
    const listId = process.env.TRELLO_LIST_ID;

    if (!apiKey || !token || !listId) {
      return NextResponse.json(
        {
          error:
            "Credențiale Trello neconfigurate pe server (TRELLO_API_KEY, TRELLO_TOKEN, TRELLO_LIST_ID).",
        },
        { status: 500 }
      );
    }

    const baseUrl = "https://api.trello.com/1";
    const params = { key: apiKey, token: token };

    const cardsRes = await fetch(
      `${baseUrl}/lists/${listId}/cards?${new URLSearchParams({
        ...params,
        fields: "name,shortUrl,url,desc,dateLastActivity",
      })}`,
      { cache: "no-store" }
    );
    if (!cardsRes.ok) {
      return NextResponse.json(
        { error: `Trello API a răspuns cu ${cardsRes.status}` },
        { status: 502 }
      );
    }
    const cards = (await cardsRes.json()) as TrelloCard[];

    if (cards.length < 2) {
      return NextResponse.json(
        { error: `Prea puține carduri pentru amestecare: ${cards.length}` },
        { status: 400 }
      );
    }

    const shuffled = shuffleArray(cards);

    // Reordonează permanent cardurile pe listă (la fel ca scriptul de amestecare Trello).
    // Eșecurile individuale nu blocă extragerea — ordinea este deja amestecată local.
    await Promise.all(
      shuffled.map((card, idx) =>
        fetch(
          `${baseUrl}/cards/${card.id}?${new URLSearchParams({
            ...params,
            pos: String((idx + 1) * 65536),
          })}`,
          { method: "PUT" }
        )
      )
    );

    const picked = shuffled[Math.floor(Math.random() * shuffled.length)];

    return NextResponse.json({ picked, count: shuffled.length });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Amestecarea Trello a eșuat." },
      { status: 500 }
    );
  }
}
