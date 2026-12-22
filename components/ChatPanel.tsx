"use client";

import { FormEvent, useEffect, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";

type Message = { role: "user" | "assistant"; text: string };

export function ChatPanel({ reportId }: { reportId: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void fetch(`/api/chat?reportId=${encodeURIComponent(reportId)}`).then(async (response) => {
      if (!response.ok) return;
      const result = await response.json() as { messages?: Message[] };
      if (active && result.messages) setMessages(result.messages);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [reportId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || busy) return;
    setMessages((current) => [...current, { role: "user", text: message }]);
    setDraft(""); setBusy(true); setError("");
    try {
      const response = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, message, history: messages.slice(-16) }),
      });
      const payload = await response.json() as { answer?: string; error?: { message?: string } };
      if (!response.ok || !payload.answer) throw new Error(payload.error?.message ?? "The assistant could not answer right now.");
      setMessages((current) => [...current, { role: "assistant", text: payload.answer! }]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The assistant could not answer right now.");
    } finally { setBusy(false); }
  }

  return <>
    {open ? <section aria-label="Credit health chat" className="fixed inset-x-3 bottom-3 z-50 flex max-h-[min(78vh,680px)] flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[min(420px,calc(100vw-2rem))]">
      <header className="flex items-center justify-between border-b border-ink-100 px-4 py-3"><div><h2 className="font-semibold text-ink-950">Credit health coach</h2><p className="text-xs text-ink-600">Answers based on this report</p></div><button type="button" aria-label="Close chat" onClick={() => setOpen(false)} className="rounded-control p-2 text-ink-700 hover:bg-surface-soft"><X size={18} /></button></header>
      <div className="min-h-32 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {messages.length === 0 ? <p className="text-sm text-ink-600">Ask about your score, loan affordability, FOIR, DPD, or a card payment what-if.</p> : messages.map((item, index) => <div key={index} className={`max-w-[92%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm ${item.role === "user" ? "ml-auto bg-brand text-white" : "bg-surface-soft text-ink-950"}`}><p>{item.text}</p></div>)}
        {busy ? <p className="text-sm text-ink-600">Checking your report…</p> : null}
        {error ? <p role="alert" className="text-sm text-attention">{error}</p> : null}
      </div>
      <form onSubmit={(event) => void submit(event)} className="flex gap-2 border-t border-ink-100 p-3"><label className="sr-only" htmlFor="credit-chat-input">Your question</label><input id="credit-chat-input" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} placeholder="Ask a credit question" className="min-w-0 flex-1 rounded-control border border-ink-200 px-3 py-2 text-sm outline-none focus:border-brand" /><button type="submit" disabled={busy || !draft.trim()} aria-label="Send question" className="rounded-control bg-brand p-2 text-white disabled:opacity-50"><Send size={18} /></button></form>
    </section> : null}
    <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={open ? "Close credit health chat" : "Open credit health chat"} className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-brand px-4 py-3 text-sm font-semibold text-white shadow-lg hover:brightness-95"><MessageCircle size={18} aria-hidden="true" /> Ask about your report</button>
  </>;
}
