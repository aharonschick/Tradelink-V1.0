import { NextResponse } from "next/server";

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

  try {
    const { issue, trade } = await request.json();
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              "You are Bob, a helpful home-repair scope assistant for TradeLink. Provide a concise likely work scope, 2-3 clarifying questions for the homeowner to answer, and a broad non-binding planning estimate range. Always note this is planning guidance, not a contractor quote or on-site diagnosis.",
          },
          {
            role: "user",
            content: `Trade: ${trade}. Issue: ${issue}`,
          },
        ],
      }),
    });

    const data = await response.json();
    const suggestion = data?.choices?.[0]?.message?.content;
    return NextResponse.json({ suggestion });
  } catch {
    return NextResponse.json({ error: "Failed to generate repair scope." }, { status: 500 });
  }
}
