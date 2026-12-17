import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const MAX_ISSUE_LENGTH = 2000;
const MAX_TRADE_LENGTH = 100;

async function getSignedInUserId(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!supabaseUrl || !supabaseAnonKey || !token) return null;

  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Bob is currently inactive because OPENAI_API_KEY is not configured on the server. You can still write your job description manually.",
      },
      { status: 503 }
    );
  }

  const userId = await getSignedInUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "Please sign in to use Bob." }, { status: 401 });
  }

  let issue: unknown;
  let trade: unknown;
  try {
    ({ issue, trade } = await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (
    typeof issue !== "string" ||
    !issue.trim() ||
    issue.length > MAX_ISSUE_LENGTH ||
    typeof trade !== "string" ||
    trade.length > MAX_TRADE_LENGTH
  ) {
    return NextResponse.json(
      { error: `Describe the issue in 1-${MAX_ISSUE_LENGTH} characters.` },
      { status: 400 }
    );
  }

  try {
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: 600,
        user: userId,
        messages: [
          {
            role: "system",
            content:
              "You are Bob, a helpful home-repair scope assistant for TradeLink. Provide a concise likely work scope, 2-3 clarifying questions for the homeowner to answer, and a broad non-binding planning estimate range. Always note this is planning guidance, not a contractor quote or on-site diagnosis.",
          },
          {
            role: "user",
            content: `Trade: ${trade.trim()}. Issue: ${issue.trim()}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      return NextResponse.json({ error: "Failed to generate repair scope." }, { status: 502 });
    }

    const data = await response.json();
    const suggestion = data?.choices?.[0]?.message?.content;
    return NextResponse.json({ suggestion });
  } catch {
    return NextResponse.json({ error: "Failed to generate repair scope." }, { status: 500 });
  }
}
