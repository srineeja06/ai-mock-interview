export async function chat(messages, { json = false } = {}) {
  const res = await fetch(`${process.env.OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "llama3.2",
      messages,
      stream: false,
      ...(json && { format: "json" }),
            options: { temperature: 0.7, num_ctx: 4096 },
    }),
  });

  if (!res.ok) throw new Error(`Ollama error: ${res.status}`);
  const data = await res.json();
  return data.message.content;
}

// Asks the AI for JSON and retries once if the reply is broken
export async function askJSON(messages, retries = 1) {
  for (let i = 0; i <= retries; i++) {
    try {
      const text = await chat(messages, { json: true });
      return JSON.parse(text);
    } catch (err) {
      if (i === retries) {
        throw new Error("AI request failed (is Ollama running?): " + err.message);
      }
    }
  }
}