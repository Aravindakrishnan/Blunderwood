/**
 * Talks to Ollama, which runs AI models on your own computer. The browser asks it directly; there is no server between.
 * Only the model you picked is ever asked.
 */
const OLLAMA = "http://127.0.0.1:11434";
/** A small model that works for the coach. */
export const SUGGESTED = "qwen3.5:4b";

export const isLocalPage = () => ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

async function ask<T>(path: string, body?: unknown, timeout = 5000, signal?: AbortSignal): Promise<T> {
  const limit = AbortSignal.timeout(timeout);
  // Browsers ask before a website may reach your own computer; saying where it's going lets them.
  const where = isLocalPage() ? {} : { targetAddressSpace: "loopback" };
  let res: Response;
  try {
    res = await fetch(OLLAMA + path, { ...where, method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined, signal: signal ? AbortSignal.any([signal, limit]) : limit } as RequestInit);
  } catch (e) {
    if (signal?.aborted) throw e;
    if (limit.aborted) throw new Error("Ollama took too long to answer. Try again, or pick a smaller model.");
    throw new Error(isLocalPage() ? "Ollama can't be reached. Is it running?" : "Ollama can't be reached. Is it running, and may this website use it?");
  }
  if (!res.ok) {
    const said = (await res.json().catch(() => ({}))) as { error?: unknown };
    throw new Error(typeof said.error === "string" ? `Ollama said: ${said.error.slice(0, 200)}` : `Ollama had a problem (${res.status}).`);
  }
  try {
    return (await res.json()) as T;
  } catch {
    throw new Error("Ollama's answer couldn't be read. Try again.");
  }
}

/** The installed models that can answer a message, in Ollama's order. */
export async function chatModels(): Promise<string[]> {
  const { models } = await ask<{ models?: { name: string }[] }>("/api/tags");
  const names = (models ?? []).map((m) => m.name);
  const chats = await Promise.all(names.map(async (model) => {
    const { capabilities } = await ask<{ capabilities?: string[] }>("/api/show", { model }).catch(() => ({ capabilities: undefined }));
    return capabilities ? capabilities.includes("completion") : !/embed/i.test(model);
  }));
  return names.filter((_, i) => chats[i]);
}

/** One answer in the given JSON shape. */
export async function askJson(model: string, system: string, user: string, shape: object, limit: number, signal?: AbortSignal): Promise<Record<string, unknown>> {
  const r = await ask<{ message?: { content?: string } }>("/api/chat", {
    model, messages: [{ role: "system", content: system }, { role: "user", content: user }], stream: false, think: false, format: shape, keep_alive: "10m",
    options: { num_ctx: 8192, temperature: 0.2, num_predict: limit, repeat_penalty: 1.1 },
  }, 240_000, signal);
  try {
    const said = JSON.parse(r.message?.content ?? "") as unknown;
    if (said && typeof said === "object" && !Array.isArray(said)) return said as Record<string, unknown>;
  } catch { /* cut off part way, or not JSON */ }
  throw new Error(`${model} gave an answer that couldn't be read. Try again, or pick another model.`);
}
