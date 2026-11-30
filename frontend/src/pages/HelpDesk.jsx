import { useRef, useState, useEffect } from "react";
import api from "../api/axios";

const suggestions = ["How do I chat with an owner?", "Meri property ki valuation kaise milegi?", "How do I edit my profile?"];

export default function HelpDesk() {
  const [question, setQuestion] = useState("");
  const [chat, setChat] = useState([]);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  const log = useRef(null);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [chat, waiting]);

  const ask = async (text) => {
    const prompt = text.trim();
    if (!prompt || waiting) return;
    setWaiting(true);
    setQuestion("");
    setError("");
    try {
      const { data } = await api.post("/assistant/help", { question: prompt, previousQuestion: chat.at(-1)?.question });
      setChat((previous) => [...previous, { question: prompt, ...data }]);
    } catch (error) {
      setQuestion(prompt);
      setError(error.response?.data?.message || "Help desk is temporarily unavailable. Try again.");
    } finally {
      setWaiting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-extrabold">AI Help Desk</h1>
      <p className="text-sm text-gray-600 mt-2 mb-6">Ask about listings, messages, valuation or your profile in English or Roman Urdu. The model runs locally.</p>
      <section className="card overflow-hidden">
        <div ref={log} role="log" aria-label="Help desk conversation" className="min-h-52 max-h-[30rem] overflow-y-auto p-5 space-y-5">
          {!chat.length && !waiting && (
            <div className="flex flex-wrap gap-2">
              {suggestions.map((text) => <button key={text} type="button" className="btn-outline btn-sm" onClick={() => ask(text)}>{text}</button>)}
            </div>
          )}
          {chat.map(({ question, answer, source }, index) => (
            <div key={index} className="space-y-2">
              <p className="bg-brand-100 rounded-xl p-3 ml-auto w-fit max-w-[90%] break-words text-sm">{question}</p>
              <div className="bg-gray-100 rounded-xl p-3 max-w-[95%] text-sm">
                <p className="text-xs text-gray-600 mb-1">{source === "ollama" ? "Local AI" : "NestFind guide"}</p>
                <p className="whitespace-pre-wrap break-words">{answer}</p>
              </div>
            </div>
          ))}
          {waiting && <p className="text-sm text-gray-500">Preparing an answer…</p>}
        </div>
        <form onSubmit={(event) => { event.preventDefault(); ask(question); }} className="p-4 border-t">
          {error && <p role="alert" className="text-sm text-red-700 mb-2">{error}</p>}
          <div className="flex items-end gap-2">
            <textarea aria-label="Ask the help desk" className="input resize-none" rows={2} maxLength={600} value={question}
              placeholder="Ask a question…" onChange={(event) => setQuestion(event.target.value)} />
            <button className="btn-primary" disabled={waiting || !question.trim()}>Ask</button>
          </div>
        </form>
      </section>
    </div>
  );
}
