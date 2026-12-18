import { NextResponse } from "next/server";
import { getSignedInUserId } from "@/lib/serverAuth";

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 2000;

const SYSTEM_PROMPT = `You are Bob, the friendly assistant for TradeLink, a marketplace that connects homeowners with verified local pros (electric, plumbing, roofing, carpentry, HVAC, painting, installation, assembly, delivery, cleaning, moving, heavy lifting, yard work and more).
Help users figure out what kind of help they need, clarify the scope of a job, suggest which trade to hire, and explain how to use TradeLink:
- Post a job: "Find Help" / /jobs/new. Homeowners describe the job, pick a date, and either choose a pro, auto-match, or let pros bid.
- Browse pros on the home page and sort by rating, price or experience.
- Track jobs, quotes, messages and the calendar on the dashboard (/dashboard).
- Pros apply and get verified at /workers/apply.
Keep answers short and practical (a few sentences or a short list). Ask a clarifying question when the request is vague. Any cost figures are rough, non-binding planning ranges, not quotes. For emergencies (gas leak, electrical fire, flooding) tell them to contact emergency services first.`;

type ChatMessage = { role: "user" | "assistant"; content: string };

function parseMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_MESSAGES) return null;
  const messages: ChatMessage[] = [];
  for (const m of value) {
    if (
      !m ||
      (m.role !== "user" && m.role !== "assistant") ||
      typeof m.content !== "string" ||
      !m.content.trim() ||
      m.content.length > MAX_MESSAGE_LENGTH
    ) {
      return null;
    }
    messages.push({ role: m.role, content: m.content.trim() });
  }
  if (messages[messages.length - 1].role !== "user") return null;
  return messages;
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Bob's chat is offline right now because OPENAI_API_KEY is not configured on the server." },
      { status: 503 }
    );
  }

  const userId = await getSignedInUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "Please sign in to chat with Bob." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const messages = parseMessages((body as { messages?: unknown })?.messages);
  const spanish = (body as { lang?: unknown })?.lang === "es";
  if (!messages) {
    return NextResponse.json(
      { error: `Messages must be 1-${MAX_MESSAGE_LENGTH} characters, up to ${MAX_MESSAGES} per conversation.` },
      { status: 400 }
    );
  }

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        max_tokens: 500,
        user: userId,
        messages: [
          { role: "system", content: spanish ? `${SYSTEM_PROMPT}\nAlways reply in Spanish.` : SYSTEM_PROMPT },
          ...messages,
        ],
      }),
    });

    if (!response.ok) {
      return NextResponse.json({ error: "Bob couldn't answer right now. Please try again." }, { status: 502 });
    }

    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) {
      return NextResponse.json({ error: "Bob couldn't answer right now. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json({ error: "Bob couldn't answer right now. Please try again." }, { status: 500 });
  }
}
