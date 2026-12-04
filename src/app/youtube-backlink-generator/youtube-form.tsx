"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Sparkles } from "lucide-react";
import { youtubeId } from "../../lib/youtube";

// The run itself happens in the generator, which asks signed-out visitors to sign in
// and then starts with the video entered here.
export default function YoutubeForm() {
  const router = useRouter();
  const [link, setLink] = useState("");
  const [error, setError] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = link.trim();
    const url = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    if (!youtubeId(url)) {
      setError("Paste a YouTube video link, like youtube.com/watch?v=… or youtu.be/…");
      return;
    }
    try { localStorage.setItem("linkpulse-hero-intent", JSON.stringify({ url, autoStart: true })); } catch { /* Storage can be blocked; the link below still fills in the form. */ }
    router.push(`/generator?url=${encodeURIComponent(url)}`);
  }

  return (
    <form className="audit-form youtube-form" onSubmit={submit}>
      <div className="audit-form-row">
        <label className="audit-input">
          <Link2 />
          <input value={link} onChange={e => { setLink(e.target.value); setError(""); }} required inputMode="url" placeholder="Paste your YouTube video link" aria-label="YouTube video link" />
        </label>
        <button className="button button-primary button-large"><Sparkles /> Generate backlinks</button>
      </div>
      {error && <div className="form-message" role="alert">{error}</div>}
      <div className="audit-form-meta"><span>Works with videos, Shorts and youtu.be links</span><span>Free account, no credit card</span></div>
    </form>
  );
}
