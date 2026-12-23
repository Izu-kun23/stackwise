import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { env } from "../env";

/** The only things the rest of the application knows about a language model. */
export interface AiProvider {
  name: string;
  model: string;
  structured<S extends z.ZodType>(system: string, prompt: string, schema: S): Promise<z.output<S>>;
  text(system: string, prompt: string): Promise<string>;
}

const TIMEOUT = 60_000;

class AnthropicProvider implements AiProvider {
  name = "Claude";
  model = env.AI_MODEL ?? "claude-opus-5-6";
  // With no key set, the SDK uses ANTHROPIC_API_KEY or the machine's Anthropic sign-in.
  private client = new Anthropic({ ...(env.AI_API_KEY ? { apiKey: env.AI_API_KEY } : {}), timeout: TIMEOUT, maxRetries: 1 });

  async structured<S extends z.ZodType>(system: string, prompt: string, schema: S) {
    const res = await this.client.messages.parse({
      model: this.model, max_tokens: 16_000, system, messages: [{ role: "user", content: prompt }],
      output_config: { effort: "low", format: zodOutputFormat(schema) },
    });
    if (res.stop_reason !== "end_turn" || !res.parsed_output) throw new Error(`No usable answer (${res.stop_reason})`);
    return schema.parse(res.parsed_output);
  }
  async text(system: string, prompt: string) {
    const res = await this.client.messages.create({ model: this.model, max_tokens: 16_000, system, messages: [{ role: "user", content: prompt }], output_config: { effort: "low" } });
    const answer = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
    if (res.stop_reason !== "end_turn" || !answer) throw new Error(`No usable answer (${res.stop_reason})`);
    return answer;
  }
}

/** Any service that speaks the Chat Completions format: OpenAI, Gemini, NVIDIA, Ollama and others. */
class CompatibleProvider implements AiProvider {
  name = "AI";
  constructor(private base: string, public model: string) {}

  private async chat(system: string, prompt: string, json: boolean): Promise<string> {
    const res = await fetch(`${this.base.replace(/\/$/, "")}/chat/completions`, {
      method: "POST", signal: AbortSignal.timeout(TIMEOUT),
      headers: { "content-type": "application/json", ...(env.AI_API_KEY ? { authorization: `Bearer ${env.AI_API_KEY}` } : {}) },
      body: JSON.stringify({ model: this.model, messages: [{ role: "system", content: system }, { role: "user", content: prompt }], ...(json ? { response_format: { type: "json_object" } } : {}) }),
    });
    if (!res.ok) throw new Error(`The AI service answered with status ${res.status}`);
    const reply = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string().min(1) }) })).min(1) }).parse(await res.json());
    return reply.choices[0]!.message.content;
  }
  async structured<S extends z.ZodType>(system: string, prompt: string, schema: S) {
    const shape = JSON.stringify(z.toJSONSchema(schema));
    const raw = await this.chat(`${system}\n\nReply with one JSON object and nothing else. It must match this JSON Schema:\n${shape}`, prompt, true);
    return schema.parse(JSON.parse(raw.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "")));
  }
  text(system: string, prompt: string) { return this.chat(system, prompt, false); }
}

function create(): AiProvider | null {
  if (env.AI_PROVIDER === "anthropic") return new AnthropicProvider();
  if (env.AI_PROVIDER === "openai-compatible") {
    if (!env.AI_BASE_URL || !env.AI_MODEL) throw new Error("AI_PROVIDER=openai-compatible needs AI_BASE_URL and AI_MODEL.");
    return new CompatibleProvider(env.AI_BASE_URL, env.AI_MODEL);
  }
  return null;
}
export const ai = create();
