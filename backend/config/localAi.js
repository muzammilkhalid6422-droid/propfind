const model = process.env.OLLAMA_MODEL || "qwen3:1.7b";
let generating = false;

async function generateLocalText(prompt, system) {
  if (generating) return null;
  generating = true;
  try {
    const response = await fetch("http://127.0.0.1:11434/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model, system, prompt, stream: false, think: false,
        options: { temperature: 0.2, num_predict: 160 },
      }),
      signal: AbortSignal.timeout(35_000),
    });
    if (!response.ok) return null;
    const result = await response.json();
    return typeof result.response === "string" ? result.response.trim() || null : null;
  } catch {
    return null;
  } finally {
    generating = false;
  }
}

module.exports = { generateLocalText };
