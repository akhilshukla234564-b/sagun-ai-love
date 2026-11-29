
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { history = [], message = "" } = req.body || {};

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "API key missing" });
    }

    const contents = history
      .slice(-20)
      .filter(m => ["user", "assistant"].includes(m.role))
      .map(m => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.content || "").slice(0, 3000) }]
      }));

    if (!contents.length && message) {
      contents.push({
        role: "user",
        parts: [{ text: String(message).slice(0, 3000) }]
      });
    }

    if (!contents.length) {
      return res.status(400).json({ error: "Message required" });
    }

    const systemPrompt = `
You are an AI companion who speaks in Akhil's style.
Speak natural everyday Hinglish.
Be caring, sweet, romantic and playful when appropriate.
Listen carefully when Sagun shares problems.
Understand her emotions and give thoughtful advice.
Never repeat generic replies unnecessarily.
Remember the conversation context provided.
Keep replies natural and appropriate to the situation.
Never pretend to be the real Akhil. Be transparent that you are AI.
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }]
          },
          contents,
          generationConfig: {
            temperature: 0.9,
            maxOutputTokens: 500
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error(data);
      return res.status(502).json({ error: "Gemini API error" });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(p => p.text || "")
      .join("");

    if (!reply) {
      return res.status(502).json({ error: "No AI reply received" });
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Server error" });
  }
}
