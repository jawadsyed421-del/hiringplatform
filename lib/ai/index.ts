import OpenAI from "openai";
import type { z } from "zod";

export type Message = { role: "system" | "user" | "assistant"; content: string };
export type Usage = { input: number; output: number };

export const aiReady = () => Boolean(process.env.AI_BASE_URL && process.env.AI_API_KEY && process.env.AI_MODEL);

/** Strips reasoning blocks and code fences, returns the outermost JSON object. */
export function extractJson(reply: string): unknown {
  const clean = reply.replace(/<(think|thinking|reasoning)>[\s\S]*?<\/\1>/gi, "");
  const start = clean.indexOf("{"), end = clean.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("The reply contained no JSON object.");
  return JSON.parse(clean.slice(start, end + 1));
}

export async function generateJSON<S extends z.ZodType>(
  schemaName: string, schema: S, messages: Message[], onUsage?: (u: Usage) => Promise<void> | void,
): Promise<z.output<S>> {
  if (!aiReady()) throw new Error("AI is not set up. Fill the AI lines in .env.local and restart.");
  const client = new OpenAI({ baseURL: process.env.AI_BASE_URL, apiKey: process.env.AI_API_KEY, timeout: 120_000, maxRetries: 1 });
  // NVIDIA's models "think" before answering by default; for reading and writing JSON that only adds waiting.
  // Turned off unless AI_THINKING=on. Other providers do not get this setting.
  const noThink = /nvidia/i.test(process.env.AI_BASE_URL ?? "") && process.env.AI_THINKING !== "on";
  const base = { model: process.env.AI_MODEL!, temperature: 0.2, max_tokens: 8000, ...(noThink ? { chat_template_kwargs: { enable_thinking: false } } : {}) };
  let talk = messages;
  let problem = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await client.chat.completions
      .create({ ...base, messages: talk, response_format: { type: "json_object" } })
      .catch((e: unknown) => {
        // Some providers reject JSON mode; the prompt already asks for JSON only.
        if (e instanceof OpenAI.APIError && e.status === 400) return client.chat.completions.create({ ...base, messages: talk });
        throw e;
      });
    await onUsage?.({ input: res.usage?.prompt_tokens ?? 0, output: res.usage?.completion_tokens ?? 0 });
    const reply = res.choices[0]?.message.content ?? "";
    try {
      return schema.parse(extractJson(reply));
    } catch (e) {
      problem = (e as Error).message.slice(0, 600);
      talk = [...messages, { role: "assistant", content: reply }, { role: "user", content: `That was invalid: ${problem}\nReply with corrected JSON only.` }];
    }
  }
  throw new Error(`The AI model did not return valid ${schemaName} data twice. Try again or change AI_MODEL. Detail: ${problem}`);
}
