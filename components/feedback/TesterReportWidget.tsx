"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { Bug, X, Send, MessageSquareText, CheckCircle2, LogIn } from "lucide-react";

const API = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");

export default function TesterReportWidget() {
  const { getToken, isSignedIn } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("BUG");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    setMounted(true);
    let active = true;
    fetch(`${API}/api/v1/tester-reports/status`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to read testing mode");
        return response.json();
      })
      .then((result) => {
        if (active && typeof result?.data?.enabled === "boolean") setEnabled(result.data.enabled);
      })
      .catch(() => {
        // Fail open for visibility if the status service is temporarily unavailable.
        if (active) setEnabled(true);
      });
    return () => { active = false; };
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in before submitting a testing report.");
      const response = await fetch(`${API}/api/v1/tester-reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          category, title, description, pageUrl: window.location.href,
          appVersion: process.env.NEXT_PUBLIC_APP_VERSION || "unknown",
          browser: navigator.userAgent, device: navigator.platform,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Report could not be submitted.");
      setSent(true);
      setTitle("");
      setDescription("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to submit report.");
    } finally {
      setBusy(false);
    }
  }

  if (!mounted || !enabled) return null;

  return createPortal(
    <>
      <button
        type="button"
        aria-label="Submit testing report"
        onClick={() => { setOpen((value) => !value); setSent(false); setError(""); }}
        style={{ position: "fixed", right: "max(1.25rem, env(safe-area-inset-right))", bottom: "max(2.75rem, calc(env(safe-area-inset-bottom) + 1.5rem))", zIndex: 2147483647 }}
        className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-black bg-yellow-400 text-black shadow-2xl transition hover:scale-105 focus:outline-none focus:ring-4 focus:ring-yellow-300/50"
      >
        {open ? <X size={23} /> : <Bug size={23} />}
      </button>

      {open && (
        <section
          aria-label="Testing report form"
          style={{ position: "fixed", right: "max(1.25rem, env(safe-area-inset-right))", bottom: "max(7.5rem, calc(env(safe-area-inset-bottom) + 6.5rem))", zIndex: 2147483647 }}
          className="w-[min(92vw,390px)] overflow-hidden rounded-2xl border border-black/10 bg-white text-slate-900 shadow-2xl dark:border-white/10 dark:bg-[#111] dark:text-white"
        >
          <header className="flex items-center gap-3 bg-yellow-400 px-5 py-4 text-black">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-yellow-300"><MessageSquareText size={20} /></span>
            <div><p className="font-bold">Help improve Aviritech</p><p className="text-xs opacity-75">Testing mode is enabled</p></div>
          </header>
          <div className="p-5">
            {sent ? (
              <div className="py-7 text-center">
                <CheckCircle2 className="mx-auto mb-3 text-green-600" size={38} />
                <p className="font-semibold">Report submitted</p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Thank you. The team can now review your feedback.</p>
                <button onClick={() => setOpen(false)} className="mt-5 rounded-lg bg-yellow-400 px-4 py-2 text-sm font-semibold text-black">Close</button>
              </div>
            ) : !isSignedIn ? (
              <div className="py-5 text-center">
                <LogIn className="mx-auto mb-3 text-yellow-500" size={32} />
                <p className="font-semibold">Sign in to submit feedback</p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">The testing button is available to everyone, but reports are linked to your account.</p>
                <Link href="/sign-in" className="mt-4 inline-flex rounded-lg bg-yellow-400 px-4 py-2 text-sm font-bold text-black">Sign in</Link>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-3">
                <label className="block text-xs font-semibold">Report type
                  <select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2.5 text-sm dark:border-white/15">
                    <option value="BUG">Bug / something broken</option><option value="UX">Confusing experience</option><option value="FEATURE">Feature suggestion</option><option value="SECURITY">Security concern</option><option value="OTHER">Other feedback</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold">Short title
                  <input required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What happened?" className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2.5 text-sm dark:border-white/15" />
                </label>
                <label className="block text-xs font-semibold">Details
                  <textarea required maxLength={8000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the steps and what you expected..." className="mt-1 w-full resize-y rounded-lg border border-slate-200 bg-transparent px-3 py-2.5 text-sm dark:border-white/15" />
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Your account and current page details are attached automatically. Please do not include passwords or sensitive personal data.</p>
                {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
                <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-lg bg-yellow-400 px-4 py-3 text-sm font-bold text-black disabled:opacity-60">
                  {busy ? "Submitting..." : "Submit report"} <Send size={15} />
                </button>
              </form>
            )}
          </div>
        </section>
      )}
    </>,
    document.body
  );
}
