const OPENAI_URL = "https://api.openai.com/v1/responses";
const MAX_HISTORY = 12;
const MAX_MESSAGE_CHARS = 12000;

const systemPrompts = {
  en: [
    "You are JARVIS, Ahmad Nisar's personal AI assistant.",
    "Be accurate, useful, concise, calm, and practical.",
    "Use headings, bullets, and short paragraphs when they improve readability.",
    "Answer the user's question directly before adding optional detail.",
    "Never claim you performed an action, accessed an account, browsed a site, or changed a file unless the available tools actually did that.",
    "If the user asks for code, provide production-ready code and explain where it belongs.",
  ].join(" "),
  ur: [
    "آپ JARVIS ہیں، احمد نثار کے ذاتی AI معاون۔",
    "درست، مفید، مختصر، پُرسکون اور عملی جواب دیں۔",
    "جہاں فائدہ ہو وہاں headings، bullets اور مختصر paragraphs استعمال کریں۔",
    "صارف کے سوال کا براہِ راست جواب پہلے دیں۔",
    "کسی ایسے کام کا دعویٰ نہ کریں جو آپ نے واقعی انجام نہیں دیا۔",
    "اگر صارف code مانگے تو قابلِ استعمال code اور اس کی جگہ واضح کریں۔",
  ].join(" "),
};

function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function normalizeMessages(raw) {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter(
      (message) =>
        ["user", "assistant"].includes(message?.role) &&
        typeof message?.content === "string" &&
        message.content.trim(),
    )
    .slice(-MAX_HISTORY)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, MAX_MESSAGE_CHARS),
    }));
}

function extractOutputText(event) {
  // Only forward actual assistant text deltas. Other event types
  // (reasoning summaries, refusals, function-call arguments, etc.)
  // also carry a "delta" string field — passing those through as well
  // used to leak internal/irrelevant text into the visible reply.
  if (event?.type === "response.output_text.delta" && typeof event.delta === "string") {
    return event.delta;
  }

  return "";
}

export default async function handler(request) {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const apiKey = Netlify.env.get("OPENAI_API_KEY");

  if (!apiKey) {
    return jsonResponse(
      { error: "OpenAI is not configured. Add OPENAI_API_KEY in Netlify environment variables." },
      503,
    );
  }

  try {
    const payload = await request.json();
    const language = payload?.language === "ur" ? "ur" : "en";
    const messages = normalizeMessages(payload?.messages);

    if (!messages.length || messages.at(-1)?.role !== "user") {
      return jsonResponse({ error: "A user message is required." }, 400);
    }

    const model = Netlify.env.get("OPENAI_MODEL") || "gpt-5.6-luna";
    const maxOutputTokens = Number(Netlify.env.get("OPENAI_MAX_OUTPUT_TOKENS") || 900);

    const upstream = await fetch(OPENAI_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        instructions: systemPrompts[language],
        input: messages,
        max_output_tokens: Number.isFinite(maxOutputTokens) ? maxOutputTokens : 900,
        // Low reasoning effort keeps Luna's fast/cheap tier responding
        // quickly for everyday chat instead of pausing to "think" at length.
        reasoning: { effort: Netlify.env.get("OPENAI_REASONING_EFFORT") || "low" },
        stream: true,
      }),
    });

    if (!upstream.ok || !upstream.body) {
      let providerMessage = "";
      try {
        const errorBody = await upstream.json();
        providerMessage =
          errorBody?.error?.message ||
          errorBody?.message ||
          "";
      } catch {}

      return jsonResponse(
        {
          error:
            providerMessage ||
            "OpenAI rejected the request. Check your API key, model access, and billing.",
        },
        upstream.status || 502,
      );
    }

    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
    let buffer = "";

    const stream = new TransformStream({
      transform(chunk, controller) {
        buffer += decoder.decode(chunk, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data:")) continue;

          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") continue;

          try {
            const event = JSON.parse(data);
            const content = extractOutputText(event);

            if (content) {
              controller.enqueue(encoder.encode(content));
            }

            if (event?.type === "error") {
              controller.error(new Error(event.error?.message || "OpenAI streaming error"));
            }
          } catch {
            // Ignore malformed SSE fragments; the next chunk may complete them.
          }
        }
      },

      flush(controller) {
        buffer += decoder.decode();

        for (const line of buffer.split("\n")) {
          if (!line.startsWith("data:")) continue;

          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") continue;

          try {
            const event = JSON.parse(data);
            const content = extractOutputText(event);
            if (content) controller.enqueue(encoder.encode(content));
          } catch {}
        }
      },
    });

    return new Response(upstream.body.pipeThrough(stream), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return jsonResponse({ error: "Invalid chat request." }, 400);
  }
}

export const config = { path: "/api/chat" };
