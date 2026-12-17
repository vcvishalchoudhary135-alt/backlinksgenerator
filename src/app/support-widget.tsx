"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Bot, Bug, CheckCircle2, Lightbulb, LoaderCircle, MessageCircle, Send, Sparkles, UserRound, X } from "lucide-react";
import { api, supabase } from "../lib/supabase";
import { SUPPORT_PHONE } from "../lib/site";

// The help bubble on every page except admin: an AI assistant for quick answers, and
// "Contact us", which creates a support ticket. Signed-in users continue in Support; guests get
// a reference number only (their ticket is never reachable by a link). No emails are sent.

type Msg = { role: "user" | "assistant"; content: string };
type Kind = "question" | "bug" | "idea";
const GREETING: Msg = { role: "assistant", content: "Hi! I'm the Backlink Generator assistant. Ask me about plans, runs, reports or your account, or pick a question below." };
const SUGGESTIONS = ["How do the free daily links work?", "How do I upgrade my plan?", "How can I check my backlinks?", "Do backlinks improve rankings?"];
const KINDS: [Kind, string, typeof Bug][] = [["question", "Question", MessageCircle], ["bug", "Bug report", Bug], ["idea", "Feature idea", Lightbulb]];
const STORE = "lp-assistant-chat";

export default function SupportWidget() {
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"ai" | "contact">("ai");
  const [signedIn, setSignedIn] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [aiError, setAiError] = useState("");
  // Contact form
  const [kind, setKind] = useState<Kind>("question");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [trap, setTrap] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{ ref: string; id?: string } | null>(null);
  const [formError, setFormError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    try { const saved = JSON.parse(sessionStorage.getItem(STORE) || "null"); if (Array.isArray(saved) && saved.length) setMessages(saved); } catch { /* ignore */ }
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { try { sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-20))); } catch { /* ignore */ } }, [messages]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest" }); }, [messages.length, thinking, open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (pathname.startsWith("/admin")) return null;

  const ask = async (text: string) => {
    const question = text.trim().slice(0, 600);
    if (!question || thinking) return;
    const next = [...messages, { role: "user" as const, content: question }];
    setMessages(next); setInput(""); setAiError(""); setThinking(true);
    try {
      // The greeting isn't sent; only the real conversation (the server keeps the last few).
      const result = await api<{ reply: string; remaining: number }>("/chat", { method: "POST", body: JSON.stringify({ messages: next.filter(m => m !== GREETING).slice(-6) }) });
      setMessages(list => [...list, { role: "assistant", content: result.reply }]);
      setLeft(result.remaining);
    } catch (cause) {
      setAiError(cause instanceof Error ? cause.message : "The assistant couldn't answer. Try Contact us.");
    }
    setThinking(false);
  };
  // "Talk to a person" opens WhatsApp (web or app) to our support number, with the user's
  // last question already typed in.
  const toPerson = () => {
    const lastQuestion = [...messages].reverse().find(m => m.role === "user")?.content ?? "";
    const text = lastQuestion ? `Hi, I need help with Backlink Generator: ${lastQuestion}` : "Hi, I need help with Backlink Generator.";
    window.open(`https://wa.me/${SUPPORT_PHONE.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true); setFormError("");
    try {
      const result = await api<{ ref: string; id?: string }>("/support/tickets", { method: "POST", body: JSON.stringify({ kind, message, name, email, website: trap, page: pathname, source: tab === "contact" && messages.length > 1 ? "assistant" : "widget" }) });
      setSent(result); setMessage("");
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Could not send. Please try again.");
    }
    setSending(false);
  };

  return (
    <>
      {/* Only while closed: the open window has its own close button. */}
      {!open && <button type="button" className="sw-bubble" onClick={() => setOpen(true)} aria-label="Open help" aria-expanded={false}><MessageCircle /><span>Help</span></button>}
      {open && (
        <section className="sw-panel" role="dialog" aria-label="Help">
          <header className="sw-head">
            <span className="sw-logo"><Bot /></span>
            <div><strong>Backlink Assistant</strong><small><i /> Online · replies in seconds</small></div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close"><X /></button>
          </header>
          <div className="sw-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "ai"} className={tab === "ai" ? "active" : ""} onClick={() => setTab("ai")}><Sparkles /> Ask AI</button>
            <button type="button" role="tab" aria-selected={tab === "contact"} className={tab === "contact" ? "active" : ""} onClick={() => { setTab("contact"); setSent(null); }}><UserRound /> Contact us</button>
          </div>

          {tab === "ai" ? (
            <>
              <div className="sw-body">
                {messages.map((m, i) => <div key={i} className={`sw-msg ${m.role}`}><p>{m.content}</p></div>)}
                {thinking && <div className="sw-msg assistant"><p className="sw-typing"><i /><i /><i /></p></div>}
                {aiError && <div className="sw-error">{aiError}</div>}
                {messages.length === 1 && <div className="sw-suggest">{SUGGESTIONS.map(s => <button type="button" key={s} onClick={() => ask(s)}>{s}</button>)}</div>}
                <div ref={endRef} />
              </div>
              <form className="sw-input" onSubmit={event => { event.preventDefault(); ask(input); }}>
                <input value={input} onChange={event => setInput(event.target.value)} maxLength={600} placeholder="Type your question…" aria-label="Your question" />
                <button type="submit" disabled={thinking || !input.trim()} aria-label="Send">{thinking ? <LoaderCircle className="spin" /> : <Send />}</button>
              </form>
              <div className="sw-foot">
                <span>{left !== null ? `${left} ${left === 1 ? "question" : "questions"} left today` : "AI answers can be wrong; a person can help."}</span>
                <button type="button" onClick={toPerson}><MessageCircle /> Talk to a person on WhatsApp</button>
              </div>
            </>
          ) : sent ? (
            <div className="sw-body sw-done">
              <span><CheckCircle2 /></span>
              <strong>Thanks, we got it!</strong>
              <p>Your reference: <b>{sent.ref}</b></p>
              {signedIn && sent.id
                ? <><p>We'll reply in your dashboard. You'll see a red dot next to Support.</p><NextLink className="button button-primary" href={`/support/${sent.id}`} onClick={() => setOpen(false)}>Open my ticket</NextLink></>
                : <p>We'll reply to your email. Keep this reference if you write to us about it.</p>}
              <button type="button" className="button button-ghost" onClick={() => setSent(null)}>Send another</button>
            </div>
          ) : (
            <form className="sw-body sw-form" onSubmit={submit}>
              <div className="sw-kinds" role="radiogroup" aria-label="Type">
                {KINDS.map(([value, label, Icon]) => <button type="button" role="radio" aria-checked={kind === value} key={value} className={kind === value ? "active" : ""} onClick={() => setKind(value)}><Icon /> {label}</button>)}
              </div>
              {kind === "idea" && <p className="sw-note">If we build your idea, you get 1 month of Starter free{signedIn ? "" : " (needs an account)"}.</p>}
              {!signedIn && <>
                <input value={name} onChange={event => setName(event.target.value)} maxLength={80} required placeholder="Your name" aria-label="Your name" />
                <input value={email} onChange={event => setEmail(event.target.value)} maxLength={200} required type="email" placeholder="Your email (we reply here)" aria-label="Your email" />
              </>}
              <textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={5000} minLength={10} required rows={4} placeholder={kind === "bug" ? "What happened, and what did you expect?" : "How can we help?"} aria-label="Message" />
              {/* Hidden from people; bots that fill it are ignored. */}
              <input className="sw-trap" tabIndex={-1} autoComplete="off" value={trap} onChange={event => setTrap(event.target.value)} aria-hidden="true" name="website" />
              {formError && <div className="sw-error">{formError}</div>}
              <button type="submit" className="button button-primary" disabled={sending}>{sending ? <LoaderCircle className="spin" /> : <Send />} Send</button>
              <small className="sw-privacy">{signedIn ? "Replies appear in Support in your dashboard." : "We reply by email. No newsletters."}</small>
            </form>
          )}
        </section>
      )}
    </>
  );
}
