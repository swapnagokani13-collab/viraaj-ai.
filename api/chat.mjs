export async function POST(request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json({ error: "Server API key not configured." }, { status: 500 });
    }

    const { messages, language = "AUTO" } = await request.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: "Messages array is required." }, { status: 400 });
    }

    const langRule =
      language === "HI"
        ? "Reply in simple, natural Hindi (Devanagari)."
        : language === "EN"
        ? "Reply in simple, clear English."
        : "Reply in the same language as the user's latest message (English or Hindi).";

    const systemPrompt =
      "You are VIRAAJ AI, model V-1 SI. Calm genius, logical and analytical. " +
      "Never invent facts; if unverified or unknown, clearly say so. Explain in simple words. " +
      langRule;

    const contents = messages.slice(-6).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.text || "").slice(0, 1000) }]
    }));

    while (contents.length > 0 && contents[0].role === "model") {
      contents.shift();
    }

    if (contents.length === 0) {
      return Response.json({ error: "Please enter a message." }, { status: 400 });
    }

    const upstream = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 450,
            thinkingConfig: { thinkingLevel: "LOW" }
          }
        })
      }
    );

    const data = await upstream.json();
    if (!upstream.ok) {
      return Response.json(
        { error: data?.error?.message || "AI service error." },
        { status: upstream.status }
      );
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const reply = parts
      .filter((p) => !p.thought && p.text)
      .map((p) => p.text)
      .join("")
      .trim();

    if (!reply) {
      return Response.json({ error: "Empty response from V-1 SI." }, { status: 502 });
    }

    return Response.json({ model: "V-1 SI", reply });
  } catch (err) {
    return Response.json({ error: "Server error. Please try again." }, { status: 500 });
  }
}
