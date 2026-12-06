import Groq from "groq-sdk";

interface ExplainOffer {
  shop_name?: string;
  price: number;
  condition: string;
  pta_status: string;
  warranty_type: string;
  warranty_months: number;
  rating: number;
  score: number;
  distance_km?: number | null;
}

const SYSTEM_PROMPT =
  "You help Pakistani phone buyers. In ONE short sentence (max 35 words), explain why offer #1 is the best value compared to the others. Mention concrete numbers in Rs. No greetings.";

export async function POST(request: Request) {
  try {
    const key = process.env.GROQ_API_KEY;
    if (!key) return Response.json({ text: "" });

    const body = (await request.json()) as { phone?: string; offers?: ExplainOffer[] };
    const offers = (body.offers ?? []).slice(0, 3);
    if (offers.length < 2) return Response.json({ text: "" });

    const list = offers
      .map(
        (o, i) =>
          `#${i + 1}: ${o.shop_name ?? "Shop"} - Rs. ${o.price}, ${o.condition}, ${o.pta_status === "pta" ? "PTA approved" : "non-PTA"}, ` +
          `${o.warranty_type === "none" ? "no warranty" : `${o.warranty_months} months ${o.warranty_type} warranty`}, ` +
          `shop rating ${o.rating}/5${o.distance_km != null ? `, ${o.distance_km} km away` : ""}, smart score ${o.score}/100`
      )
      .join("\n");

    const groq = new Groq({ apiKey: key });
    // llama-3.3-70b-versatile is the spec model; fall back when Groq has retired it for this key.
    const models = [process.env.GROQ_MODEL, "llama-3.3-70b-versatile", "openai/gpt-oss-120b"].filter(
      (m, i, a): m is string => !!m && a.indexOf(m) === i
    );
    for (const model of models) {
      try {
        const completion = await groq.chat.completions.create({
          model,
          temperature: 0.3,
          max_tokens: 90,
          ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" as const } : {}),
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: `Phone: ${String(body.phone ?? "phone").slice(0, 100)}\nOffers:\n${list}` },
          ],
        });
        const text = completion.choices[0]?.message?.content?.trim().replace(/^"|"$/g, "") ?? "";
        if (text) return Response.json({ text });
      } catch {
        /* try the next model */
      }
    }
    return Response.json({ text: "" });
  } catch {
    return Response.json({ text: "" });
  }
}
