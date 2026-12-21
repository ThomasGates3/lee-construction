"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { site } from "@/lib/site";
import { CheckIcon } from "./Icons";

/**
 * Quote quiz: one tap per screen about the build, then contact details last.
 * It screens leads before the builder ever picks up the phone: every answer is
 * scored and the builder's alert says Hot, Warm or Nurture.
 *
 * Demo only: it shows the result and sends nothing. Before launch, post the fields
 * (including `lead_rating`) to the builder's inbox or CRM from a Next.js route
 * (Resend, Formspree, GoHighLevel, etc.) and fire the missed-call text-back from there.
 */

type Option = { label: string; hint?: string; score: number };
type Question = { key: "project" | "priorities" | "land" | "budget" | "timeline"; title: string; help?: string; multi?: number; options: Option[] };

const questions: Question[] = [
  {
    key: "project",
    title: "What are you planning?",
    options: [
      { label: "A new custom home", hint: "Start from one of our plans or your own", score: 1 },
      { label: "Build on land I already have", hint: "We check the lot first", score: 1 },
      { label: "An addition or big renovation", hint: "Add space to the home you love", score: 1 },
      { label: "Just exploring for now", hint: "No pressure, we'll send ideas", score: 0 },
    ],
  },
  {
    key: "priorities",
    title: "What matters most to you?",
    help: "Pick up to two.",
    multi: 2,
    options: [
      { label: "Staying on budget", score: 0 },
      { label: "Moving in on time", score: 0 },
      { label: "Design and finishes", score: 0 },
      { label: "Energy efficiency", score: 0 },
      { label: "A builder who keeps me updated", score: 0 },
      { label: "Room for family to grow", score: 0 },
    ],
  },
  {
    key: "land",
    title: "Where are you with land?",
    options: [
      { label: "I own a lot", hint: "Ready for a site walk", score: 2 },
      { label: "A lot is under contract", hint: "We can check it before you close", score: 1 },
      { label: "Still looking", hint: "We'll help you find one that works", score: 0 },
    ],
  },
  {
    key: "budget",
    title: "What budget feels right for the build?",
    help: "Land not included. A range is fine.",
    options: [
      { label: "Under $400k", score: 0 },
      { label: "$400k to $700k", score: 1 },
      { label: "$700k to $1M", score: 2 },
      { label: "$1M and up", score: 2 },
      { label: "Not sure yet", hint: "We'll talk it through", score: 0 },
    ],
  },
  {
    key: "timeline",
    title: "When would you like to break ground?",
    options: [
      { label: "As soon as possible", score: 2 },
      { label: "In the next 6 months", score: 2 },
      { label: "6 to 12 months out", score: 1 },
      { label: "A year or more", score: 0 },
    ],
  },
];

type Answers = Record<Question["key"], string[]>;
const empty: Answers = { project: [], priorities: [], land: [], budget: [], timeline: [] };
const contactStep = questions.length;

function rate(a: Answers) {
  let score = 0;
  for (const q of questions) {
    for (const picked of a[q.key]) score += q.options.find((o) => o.label === picked)?.score ?? 0;
  }
  if (score >= 6) return { label: "Hot lead", note: "Ready to build soon. Call today.", tone: "bg-copper-400 text-stone-900" };
  if (score >= 3) return { label: "Warm lead", note: "Serious, still planning. Call this week.", tone: "bg-white/15 text-stone-50" };
  return { label: "Nurture", note: "Early stage. Send the plan book, check back later.", tone: "bg-white/5 text-stone-300 ring-1 ring-white/15" };
}

function nextStepFor(land: string) {
  if (land === "I own a lot") return "We'll call within one business day to set up a free site walk at your lot.";
  if (land === "A lot is under contract") return "We'll call within one business day and look at the lot with you before your contract deadline.";
  return `We'll call within one business day and send a few lots in ${site.region} that suit what you want to build.`;
}

export function QuoteQuiz() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>(empty);
  const [plan, setPlan] = useState("");
  const [sent, setSent] = useState<{ first: string; zip: string } | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const touched = useRef(false);

  useEffect(() => {
    const pick = (e: Event) => {
      setPlan((e as CustomEvent<string>).detail);
      setAnswers((a) => ({ ...a, project: a.project.length ? a.project : ["A new custom home"] }));
      setSent(null);
      setStep(1);
    };
    window.addEventListener("pick-plan", pick);
    return () => window.removeEventListener("pick-plan", pick);
  }, []);

  // Move focus to the new question so keyboard and screen-reader users follow along.
  useEffect(() => {
    if (touched.current) titleRef.current?.focus({ preventScroll: true });
  }, [step, sent]);

  const go = (s: number) => {
    touched.current = true;
    setStep(s);
  };

  const choose = (q: Question, label: string) => {
    if (q.multi) {
      setAnswers((a) => {
        const cur = a[q.key];
        if (cur.includes(label)) return { ...a, [q.key]: cur.filter((x) => x !== label) };
        if (cur.length >= q.multi!) return { ...a, [q.key]: [...cur.slice(1), label] };
        return { ...a, [q.key]: [...cur, label] };
      });
      return;
    }
    setAnswers((a) => ({ ...a, [q.key]: [label] }));
    window.setTimeout(() => go(step + 1), 220);
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (String(data.get("company_website") ?? "")) return; // bot
    const first = String(data.get("name") ?? "").trim().split(/\s+/)[0] ?? "";
    touched.current = true;
    setSent({ first, zip: String(data.get("location") ?? "").trim() });
  };

  const restart = () => {
    setAnswers(empty);
    setPlan("");
    setSent(null);
    go(0);
  };

  const field =
    "mt-2 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-stone-50 placeholder:text-stone-500 focus:border-copper-300 focus:outline-none focus:ring-2 focus:ring-copper-300/30";

  if (sent) {
    const r = rate(answers);
    const land = answers.land[0] ?? "";
    return (
      <div className="flex flex-col gap-5">
        <div className="rounded-3xl bg-white/5 p-7 ring-1 ring-white/10 md:p-9">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-copper-400 text-stone-900">
            <CheckIcon className="h-6 w-6" />
          </span>
          <h3 ref={titleRef} tabIndex={-1} className="mt-6 font-display text-3xl outline-none">
            Thanks{sent.first ? `, ${sent.first}` : ""}. Your build is on our desk.
          </h3>
          <p className="mt-3 leading-relaxed text-stone-300">{nextStepFor(land)}</p>
          <dl className="mt-6 grid gap-2 text-sm">
            {questions.map((q) =>
              answers[q.key].length ? (
                <div key={q.key} className="flex justify-between gap-4 border-b border-white/10 pb-2">
                  <dt className="text-stone-400">{q.title.replace("?", "")}</dt>
                  <dd className="text-right text-stone-100">{answers[q.key].join(", ")}</dd>
                </div>
              ) : null,
            )}
            {plan && (
              <div className="flex justify-between gap-4 border-b border-white/10 pb-2">
                <dt className="text-stone-400">Plan</dt>
                <dd className="text-right text-stone-100">{plan}</dd>
              </div>
            )}
          </dl>
          <p className="mt-6 text-sm text-stone-400">
            Need us sooner? Call{" "}
            <a href={site.phoneHref} className="text-copper-300 underline-offset-4 hover:underline">{site.phone}</a>.
          </p>
        </div>

        <div className="rounded-3xl border border-dashed border-white/20 p-6 md:p-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-stone-500">Demo: the alert {site.shortName} would get</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider ${r.tone}`}>{r.label}</span>
            <span className="text-sm text-stone-300">{r.note}</span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-stone-400">
            {sent.first || "New lead"}
            {sent.zip ? ` (${sent.zip})` : ""}: {[answers.project[0], land, answers.budget[0], answers.timeline[0]].filter(Boolean).join(" · ")}
            {answers.priorities.length ? `. Cares most about ${answers.priorities.join(" and ").toLowerCase()}.` : "."}
          </p>
          <div className="mt-5 flex flex-wrap gap-4 text-sm">
            <button type="button" onClick={restart} className="font-semibold text-copper-300 underline-offset-4 hover:underline">
              Try it again
            </button>
            <span className="text-stone-500">Nothing was sent. This form isn&apos;t connected yet.</span>
          </div>
        </div>
      </div>
    );
  }

  const q = questions[step];
  const total = questions.length + 1;
  const pct = Math.round(((step + 1) / total) * 100);

  return (
    <form onSubmit={onSubmit} className="relative rounded-3xl bg-white/5 p-6 ring-1 ring-white/10 md:p-8" aria-label="Get your build quote">
      <div className="flex items-center justify-between text-xs uppercase tracking-[0.2em] text-stone-400">
        <span>Your build quote · about 60 seconds</span>
        <span>
          {step + 1} of {total}
        </span>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-copper-300 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>

      {/* answers ride along as hidden fields so the final submit carries everything */}
      {questions.map((qq) => (
        <input key={qq.key} type="hidden" name={qq.key} value={answers[qq.key].join(", ")} />
      ))}
      <input type="hidden" name="plan" value={plan} />
      <input type="hidden" name="lead_rating" value={rate(answers).label} />

      {q && (
        <fieldset className="mt-7 min-h-[22rem]">
          <legend className="contents">
            <h3 ref={titleRef} tabIndex={-1} className="font-display text-2xl leading-snug text-stone-50 outline-none md:text-3xl">
              {q.title}
            </h3>
          </legend>
          {q.help && <p className="mt-2 text-sm text-stone-400">{q.help}</p>}
          {plan && step === 1 && (
            <p className="mt-3 inline-flex items-center gap-3 rounded-full bg-white/5 px-4 py-2 text-sm text-stone-200">
              Plan: <span className="text-copper-300">{plan}</span>
              <button type="button" onClick={() => setPlan("")} className="text-stone-400 hover:text-stone-200">
                Clear
              </button>
            </p>
          )}
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {q.options.map((o) => {
              const on = answers[q.key].includes(o.label);
              return (
                <button
                  key={o.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => choose(q, o.label)}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition ${
                    on ? "border-copper-300 bg-copper-300/15" : "border-white/15 hover:border-white/40 hover:bg-white/5"
                  }`}
                >
                  <span>
                    <span className={`block font-semibold ${on ? "text-copper-300" : "text-stone-50"}`}>{o.label}</span>
                    {o.hint && <span className="mt-0.5 block text-xs text-stone-400">{o.hint}</span>}
                  </span>
                  <span
                    className={`flex h-5 w-5 flex-none items-center justify-center ${q.multi ? "rounded-md" : "rounded-full"} border ${
                      on ? "border-copper-300 bg-copper-300 text-stone-900" : "border-white/30"
                    }`}
                    aria-hidden
                  >
                    {on && <CheckIcon className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex items-center justify-between gap-4">
            {step > 0 ? (
              <button type="button" onClick={() => go(step - 1)} className="text-sm font-semibold text-stone-300 hover:text-stone-50">
                ← Back
              </button>
            ) : (
              <span className="text-xs text-stone-500">Tap an answer to keep going.</span>
            )}
            {(q.multi || answers[q.key].length > 0) && (
              <button
                type="button"
                onClick={() => go(step + 1)}
                className="rounded-full bg-copper-400 px-6 py-3 text-sm font-semibold text-stone-900 transition hover:bg-copper-300"
              >
                {q.multi && !answers[q.key].length ? "Skip" : "Next"}
              </button>
            )}
          </div>
        </fieldset>
      )}

      {step === contactStep && (
        <div className="mt-7 grid gap-5">
          <div>
            <h3 ref={titleRef} tabIndex={-1} className="font-display text-2xl leading-snug text-stone-50 outline-none md:text-3xl">
              Where should we send your build plan?
            </h3>
            <p className="mt-2 text-sm text-stone-400">A builder, not a call center, reads every one of these.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm text-stone-300">
              Full name
              <input required name="name" autoComplete="name" className={field} placeholder="Jordan Smith" />
            </label>
            <label className="text-sm text-stone-300">
              Phone
              <input required name="phone" type="tel" autoComplete="tel" className={field} placeholder="(404) 555-0123" />
            </label>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm text-stone-300">
              Email
              <input required name="email" type="email" autoComplete="email" className={field} placeholder="you@email.com" />
            </label>
            <label className="text-sm text-stone-300">
              City or ZIP of the build
              <input name="location" autoComplete="postal-code" className={field} placeholder="Fayetteville or 30214" />
            </label>
          </div>
          <label className="text-sm text-stone-300">
            Anything else we should know? <span className="text-stone-500">(optional)</span>
            <textarea name="message" rows={3} className={field} placeholder="Size, style, must-haves..." />
          </label>
          {/* honeypot: real visitors never see or fill this, bots do */}
          <input type="text" name="company_website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
          <label className="flex gap-3 text-xs leading-relaxed text-stone-400">
            <input type="checkbox" name="sms_ok" className="mt-0.5 h-4 w-4 flex-none accent-[#dc9a5e]" />
            Text me about my request. Message and data rates may apply. Reply STOP to opt out.
          </label>
          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <button type="button" onClick={() => go(step - 1)} className="rounded-full border border-white/20 px-6 py-3.5 font-semibold text-stone-100 transition hover:bg-white/10">
              Back
            </button>
            <button type="submit" className="flex-1 rounded-full bg-copper-400 px-6 py-3.5 font-semibold text-stone-900 transition hover:bg-copper-300">
              Get my build plan
            </button>
          </div>
          <p className="text-xs text-stone-500">No cost, no obligation. We reply within one business day and never share your information.</p>
        </div>
      )}
    </form>
  );
}
