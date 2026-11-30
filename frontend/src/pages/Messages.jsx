import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const intervalMs = 4000;
const time = new Intl.DateTimeFormat("en-PK", { dateStyle: "short", timeStyle: "short" });
const mergeMessages = (old, incoming) => [...new Map([...old, ...incoming].map((message) => [message._id, message])).values()]
  .sort((a, b) => a._id.localeCompare(b._id));

function Conversation({ id, details, onActivity }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [syncError, setSyncError] = useState("");
  const log = useRef(null);
  const initial = useRef(true);
  const keepAtBottom = useRef(true);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    const refresh = async () => {
      try {
        const { data } = await api.get(`/chat/${id}/messages`, { signal: controller.signal });
        setMessages((old) => mergeMessages(old, data.messages));
        if (initial.current) setHasMore(data.hasMore);
        initial.current = false;
        setSyncError("");
      } catch (error) {
        if (!controller.signal.aborted) setSyncError(error.response?.data?.message || "Could not refresh messages.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          timer = setTimeout(refresh, intervalMs);
        }
      }
    };
    refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [id]);

  const latestId = messages.at(-1)?._id;
  useEffect(() => {
    if (keepAtBottom.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [latestId]);

  const send = async (event) => {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      const { data } = await api.post(`/chat/${id}/messages`, { text: draft });
      keepAtBottom.current = true;
      setMessages((old) => mergeMessages(old, [data]));
      setDraft("");
      onActivity();
    } catch (error) {
      setError(error.response?.data?.message || "Could not send your message.");
    } finally {
      setSending(false);
    }
  };

  const loadEarlier = async () => {
    setLoadingEarlier(true);
    setError("");
    try {
      const { data } = await api.get(`/chat/${id}/messages`, { params: { before: messages[0]._id } });
      setMessages((old) => mergeMessages(old, data.messages));
      setHasMore(data.hasMore);
    } catch {
      setError("Could not load earlier messages.");
    } finally {
      setLoadingEarlier(false);
    }
  };

  return (
    <section className="card min-w-0 flex flex-col">
      <header className="border-b px-5 py-4">
        <h2 className="font-bold">{details?.other?.name || "Conversation"}</h2>
        {details && <Link to={`/property/${details.property}`} className="text-sm text-brand-700 hover:underline">{details.title}</Link>}
      </header>
      <div ref={log} className="h-[25rem] overflow-y-auto p-4 space-y-3" role="log" aria-label="Chat messages"
        onScroll={(event) => {
          const panel = event.currentTarget;
          keepAtBottom.current = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 40;
        }}>
        {hasMore && <button type="button" className="btn-outline btn-sm block mx-auto" onClick={loadEarlier} disabled={loadingEarlier}>Load earlier messages</button>}
        {loading && <p className="text-sm text-gray-500">Loading messages…</p>}
        {!loading && !messages.length && !syncError && <p className="text-sm text-gray-500">Send the first message about this listing.</p>}
        {messages.map((message) => {
          const mine = message.sender === user._id;
          return (
            <div key={message._id} className={`w-fit max-w-[85%] rounded-xl px-4 py-2 ${mine ? "ml-auto bg-brand-100 text-brand-900" : "bg-gray-100"}`}>
              <p className="whitespace-pre-wrap break-words text-sm">{message.text}</p>
              <time className="block mt-1 text-xs text-gray-600" dateTime={message.createdAt}>{time.format(new Date(message.createdAt))}</time>
            </div>
          );
        })}
      </div>
      <form onSubmit={send} className="border-t p-4">
        {(error || syncError) && <p role="status" className="mb-2 text-sm text-red-700">{error || syncError}</p>}
        <div className="flex items-end gap-2">
          <textarea aria-label="Message" placeholder="Write a message…" rows={2} maxLength={2000}
            className="input resize-none" value={draft} disabled={sending} onChange={(event) => setDraft(event.target.value)} />
          <button className="btn-primary" disabled={loading || sending || !draft.trim()}>Send</button>
        </div>
      </form>
    </section>
  );
}

export default function Messages() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const property = params.get("property");
  const navigate = useNavigate();
  const [threads, setThreads] = useState(null);
  const [error, setError] = useState("");
  const [openError, setOpenError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!property) return;
    const controller = new AbortController();
    setOpenError("");
    api.post(`/chat/property/${encodeURIComponent(property)}`, null, { signal: controller.signal })
      .then(({ data }) => navigate(`/messages/${data._id}`, { replace: true }))
      .catch((error) => {
        if (!controller.signal.aborted) setOpenError(error.response?.data?.message || "Could not open this conversation.");
      });
    return () => controller.abort();
  }, [property, navigate]);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    const load = async () => {
      try {
        const { data } = await api.get("/chat", { signal: controller.signal });
        setThreads(data);
        setError("");
      } catch {
        if (!controller.signal.aborted) setError("Could not load conversations. Retrying…");
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(load, intervalMs);
      }
    };
    load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, refresh]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-extrabold mb-5">Messages</h1>
      {(error || openError) && <p role="alert" className="mb-4 text-red-700">{openError || error}</p>}
      <div className="grid gap-4 md:grid-cols-[minmax(220px,1fr)_2fr]">
        <aside className="card overflow-hidden self-start md:max-h-[34rem] md:overflow-y-auto" aria-label="Conversations">
          {!threads && <p className="p-4 text-sm text-gray-500">Loading conversations…</p>}
          {threads?.length === 0 && <p className="p-4 text-sm text-gray-500">No conversations yet.</p>}
          {threads?.map((thread) => (
            <Link key={thread._id} to={`/messages/${thread._id}`} aria-current={id === thread._id ? "page" : undefined}
              className={`block border-b last:border-b-0 p-4 hover:bg-gray-50 ${id === thread._id ? "bg-brand-50" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold truncate">{thread.other?.name || "Former member"}</span>
                {thread.unread && <span className="badge bg-brand-100 text-brand-800">New</span>}
              </div>
              <p className="truncate text-sm font-medium">{thread.title}</p>
              {thread.latest && <p className="truncate text-sm text-gray-500">{thread.latest.text}</p>}
            </Link>
          ))}
        </aside>
        {id ? <Conversation key={id} id={id} details={threads?.find((thread) => thread._id === id)}
          onActivity={() => setRefresh((count) => count + 1)} /> : (
          <div className="card p-6 text-gray-500">
            {property && !openError ? "Opening conversation…" : "Choose a conversation or open a listing to chat with its owner."}
          </div>
        )}
      </div>
    </div>
  );
}
