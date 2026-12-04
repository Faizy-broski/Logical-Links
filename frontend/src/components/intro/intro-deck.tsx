"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft, ArrowRight, Bell, CalendarDays, ChevronDown, ChevronRight, LayoutDashboard, PackageSearch,
} from "lucide-react";
import { MeetingPanel } from "./meeting-panel";

// Palette supplied by LLC for the Private Business Introduction.
const C = {
  sidebar: "#F9F4EB",
  bg: "#FCFAF5",
  footer: "#F4EADE",
  active: "#EBD8BA",
  button: "#BF985E",
  accent: "#B8925A",
  text: "#283946",
};

const SLIDES = [
  { id: "welcome", label: "Welcome" },
  { id: "who", label: "Who We Are" },
  { id: "services", label: "Our Services" },
  { id: "industries", label: "Industry Solutions" },
  { id: "technology", label: "Technology" },
  { id: "connect", label: "Let's Connect" },
] as const;

const SERVICES = [
  ["Freight Brokerage", "We connect your business with transportation providers suited to your shipping needs, simplifying freight coordination and helping keep your operations moving."],
  ["Full Truckload (FTL)", "Through dedicated truck capacity tailored to your shipment requirements, we make it easier to plan larger freight movements with greater confidence."],
  ["Less Than Truckload (LTL)", "For smaller shipments, we offer access to suitable freight solutions that provide flexibility without requiring an entire trailer."],
  ["Dedicated Freight", "Our dedicated freight arrangements are designed around your business's ongoing needs, supporting consistency and dependable movement of goods."],
  ["Specialty and Heavy Transport", "From oversized shipments to heavy equipment, we connect your business with transportation providers suited to the specific requirements of the job."],
  ["Auto Transport", "Our auto transport solutions accommodate individual vehicles and multiple-unit movements, with arrangements tailored to your business's shipping requirements."],
  ["Courier and Last-Mile Delivery", "Timely, dependable delivery solutions for medical and e-commerce shipments, as well as scheduled courier requirements."],
] as const;

const HEALTHCARE = [
  "Medical courier and delivery",
  "Laboratory and diagnostic deliveries",
  "Pharmacy and healthcare supply deliveries",
  "Scheduled and time-sensitive deliveries",
];
const CORPORATE = [
  "Freight and transportation coordination",
  "Full Truckload and Less Than Truckload",
  "Dedicated freight",
  "Specialty and heavy equipment transportation",
  "Auto transport",
  "Courier and last-mile delivery",
];

/* ─── small pieces ────────────────────────────────────────────────────────── */

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <span className="h-px w-10" style={{ background: C.accent }} />
      <span className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ color: C.accent }}>{children}</span>
    </div>
  );
}

function Heading({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <h2 className={`font-bold leading-[1.1] tracking-tight ${className}`} style={{ color: C.text }}>
      {children}
    </h2>
  );
}

function Rule() {
  return <span className="mt-5 block h-0.5 w-14" style={{ background: C.accent }} />;
}

function Body({ children }: { children: React.ReactNode }) {
  return <p className="text-[15px] leading-relaxed sm:text-base" style={{ color: C.text }}>{children}</p>;
}

function Slide({ children, active }: { children: React.ReactNode; active: boolean }) {
  return (
    <section
      aria-hidden={!active}
      inert={!active}
      className="h-full w-full shrink-0 overflow-y-auto"
    >
      {children}
    </section>
  );
}

function ServicesAccordion() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="mt-6 divide-y" style={{ borderColor: C.active }}>
      {SERVICES.map(([title, body], i) => {
        const isOpen = open === i;
        return (
          <div key={title} className="border-b first:border-t" style={{ borderColor: C.active }}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              className="flex w-full items-center gap-4 py-3.5 text-left"
            >
              <span className="w-6 text-sm font-semibold" style={{ color: C.accent }}>{String(i + 1).padStart(2, "0")}</span>
              <span className="flex-1 text-[15px] font-semibold sm:text-base" style={{ color: C.text }}>{title}</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                style={{ color: C.accent }}
              />
            </button>
            <div className={`grid transition-all duration-300 ease-out ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
              <div className="overflow-hidden">
                <p className="pb-4 pl-10 pr-6 text-sm leading-relaxed" style={{ color: C.text }}>{body}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─── deck ────────────────────────────────────────────────────────────────── */

export function IntroDeck() {
  const [index, setIndex] = useState(0);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const last = SLIDES.length - 1;

  const go = useCallback((n: number) => setIndex(Math.min(last, Math.max(0, n))), [last]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (meetingOpen) return;
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, go, meetingOpen]);

  const counter = `${String(index + 1).padStart(2, "0")} / ${String(SLIDES.length).padStart(2, "0")}`;

  return (
    <main className="flex min-h-dvh items-center justify-center p-0 sm:p-6" style={{ background: C.footer }}>
      <div
        className="relative flex h-dvh w-full max-w-[1200px] flex-col overflow-hidden border-[#E8DCC8] shadow-[0_20px_60px_-20px_rgba(40,57,70,0.25)] sm:h-[min(720px,calc(100dvh-3rem))] sm:rounded-2xl sm:border md:flex-row"
        style={{ background: C.bg, color: C.text }}
      >
        {/* Sidebar (desktop) */}
        <aside className="hidden w-60 shrink-0 flex-col border-r md:flex" style={{ background: C.sidebar, borderColor: "#E8DCC8" }}>
          <div className="px-6 pb-5 pt-7">
            <p className="text-lg font-bold tracking-wide">LOGICAL LINKS</p>
            <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.18em] opacity-70">Private Introduction</p>
            <span className="mt-4 block h-px w-24" style={{ background: C.accent }} />
          </div>
          <nav className="flex-1 space-y-1 px-0 py-2" aria-label="Presentation sections">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                aria-current={i === index ? "step" : undefined}
                className="flex w-full items-center gap-4 border-l-[3px] px-6 py-3 text-left text-sm transition-colors hover:bg-[#F3E7D2]"
                style={{
                  background: i === index ? C.active : undefined,
                  borderColor: i === index ? C.accent : "transparent",
                  fontWeight: i === index ? 600 : 400,
                }}
              >
                <span className="text-xs tabular-nums opacity-70">{String(i + 1).padStart(2, "0")}</span>
                {s.label}
              </button>
            ))}
          </nav>
          <p className="px-6 pb-6 text-sm tabular-nums" style={{ color: C.accent }}>
            <span className="font-semibold">{counter.split(" / ")[0]}</span> / {counter.split(" / ")[1]}
          </p>
        </aside>

        {/* Top bar (mobile) */}
        <header className="shrink-0 border-b md:hidden" style={{ background: C.sidebar, borderColor: "#E8DCC8" }}>
          <div className="flex items-baseline justify-between px-5 pt-4">
            <div>
              <p className="text-base font-bold tracking-wide">LOGICAL LINKS</p>
              <p className="text-[9px] font-medium uppercase tracking-[0.18em] opacity-70">Private Introduction</p>
            </div>
            <p className="text-xs tabular-nums" style={{ color: C.accent }}>{counter}</p>
          </div>
          <nav className="flex gap-1.5 overflow-x-auto px-4 pb-3 pt-3" aria-label="Presentation sections">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                className="shrink-0 rounded-full px-3 py-1.5 text-xs"
                style={{ background: i === index ? C.active : "transparent", fontWeight: i === index ? 600 : 400 }}
              >
                {s.label}
              </button>
            ))}
          </nav>
        </header>

        {/* Slides + footer */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <div
              className="flex h-full transition-transform duration-500 ease-[cubic-bezier(0.22,0.8,0.28,1)]"
              style={{ transform: `translateX(-${index * 100}%)` }}
            >
              {/* 01 Welcome */}
              <Slide active={index === 0}>
                <div className="relative flex min-h-full flex-col md:flex-row">
                  <div className="relative z-10 flex flex-1 flex-col justify-center px-7 py-8 sm:px-12 md:w-[52%] md:flex-none">
                    <Eyebrow>Welcome</Eyebrow>
                    <Heading className="mt-5 text-4xl sm:text-5xl">Welcome to<br />Logical Links</Heading>
                    <Rule />
                    <div className="mt-6 max-w-md space-y-4">
                      <Body>We&apos;re pleased to introduce you to Logical Links Corp. Thank you for taking the time to learn more about our company.</Body>
                      <Body>We look forward to sharing how our logistics, freight brokerage, and delivery solutions can support your organization&apos;s needs.</Body>
                      <p className="text-[15px] font-semibold italic" style={{ color: C.accent }}>It&apos;s a pleasure to connect with you.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => go(1)}
                      className="mt-7 inline-flex w-fit items-center gap-2 rounded-md px-8 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                      style={{ background: C.button }}
                    >
                      Next <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="relative order-first h-52 w-full md:absolute md:inset-y-0 md:right-0 md:order-none md:h-auto md:w-[56%]">
                    <Image
                      src="/intro/welcome.jpg"
                      alt="A Logical Links representative"
                      fill
                      priority
                      sizes="(min-width: 768px) 560px, 100vw"
                      className="object-cover object-[60%_20%]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#FCFAF5] md:bg-gradient-to-r md:from-[#FCFAF5] md:via-[#FCFAF5]/40 md:to-transparent" />
                  </div>
                </div>
              </Slide>

              {/* 02 Who We Are */}
              <Slide active={index === 1}>
                <div className="flex min-h-full flex-col justify-center px-7 py-8 sm:px-14">
                  <Eyebrow>Who We Are</Eyebrow>
                  <Heading className="mt-5 max-w-2xl text-3xl sm:text-4xl">A Canadian Logistics and Freight Brokerage Company.</Heading>
                  <Rule />
                  <div className="mt-7 max-w-2xl space-y-4">
                    <Body>Logical Links Corp. is a Canadian logistics and freight brokerage company serving both business and residential customers.</Body>
                    <Body>We coordinate freight, specialized transport, and delivery services to meet a variety of customer requirements.</Body>
                    <Body>Our goal is to make logistics easier to manage through dependable coordination, practical solutions, and clear communication.</Body>
                  </div>
                </div>
              </Slide>

              {/* 03 Our Services */}
              <Slide active={index === 2}>
                <div className="px-7 py-8 sm:px-14">
                  <Eyebrow>Our Services</Eyebrow>
                  <Heading className="mt-5 text-3xl sm:text-4xl">Logistics Solutions for Different Needs.</Heading>
                  <p className="mt-4 max-w-2xl text-[15px] leading-relaxed">
                    Explore how Logical Links helps businesses coordinate their transportation and delivery requirements with practical solutions and clear communication.
                  </p>
                  <ServicesAccordion />
                </div>
              </Slide>

              {/* 04 Industry Solutions */}
              <Slide active={index === 3}>
                <div className="flex min-h-full flex-col justify-center px-7 py-8 sm:px-14">
                  <Eyebrow>Industry Solutions</Eyebrow>
                  <Heading className="mt-5 text-3xl sm:text-4xl">Supporting Different Industries.</Heading>
                  <Rule />
                  <div className="mt-8 grid gap-5 md:grid-cols-2">
                    {([["Healthcare", HEALTHCARE], ["Corporate", CORPORATE]] as const).map(([title, items]) => (
                      <div key={title} className="rounded-xl border p-6" style={{ background: C.sidebar, borderColor: C.active }}>
                        <h3 className="text-lg font-bold" style={{ color: C.accent }}>{title}</h3>
                        <ul className="mt-4 space-y-2.5">
                          {items.map((item) => (
                            <li key={item} className="flex items-start gap-2.5 text-[15px] leading-snug">
                              <ChevronRight className="mt-0.5 h-4 w-4 shrink-0" style={{ color: C.accent }} />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </Slide>

              {/* 05 Technology / Access Hub */}
              <Slide active={index === 4}>
                <div className="flex min-h-full flex-col justify-center px-7 py-8 sm:px-14">
                  <Eyebrow>Introducing Access Hub</Eyebrow>
                  <Heading className="mt-5 max-w-2xl text-3xl sm:text-4xl">Your Shipments. Greater Visibility. One Convenient Hub.</Heading>
                  <Rule />
                  <div className="mt-7 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
                    <div className="space-y-4">
                      <Body>Access Hub gives your organization a convenient way to access shipment information and follow delivery progress through one centralized platform.</Body>
                      <Body>With shipment details and available delivery updates accessible in one place, your team can stay informed, spend less time chasing information, and have greater visibility into shipments managed by Logical Links.</Body>
                      <p className="pt-1 text-[15px] font-semibold italic leading-relaxed" style={{ color: C.accent }}>
                        At Logical Links, dependable service goes beyond moving shipments. It&apos;s also about keeping you informed along the way.
                      </p>
                    </div>
                    <ul className="grid gap-3 self-start">
                      {([[PackageSearch, "Shipment details"], [Bell, "Delivery updates"], [LayoutDashboard, "One centralized platform"]] as const).map(([Icon, label]) => (
                        <li key={label} className="flex items-center gap-4 rounded-xl border px-5 py-4" style={{ background: C.sidebar, borderColor: C.active }}>
                          <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: C.active }}>
                            <Icon className="h-5 w-5" style={{ color: C.accent }} />
                          </span>
                          <span className="text-sm font-semibold">{label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Slide>

              {/* 06 Let's Connect */}
              <Slide active={index === 5}>
                <div className="flex min-h-full flex-col justify-center px-7 py-8 sm:px-14">
                  <Eyebrow>Let&apos;s Connect</Eyebrow>
                  <Heading className="mt-5 max-w-2xl text-3xl sm:text-4xl">More Than Moving Shipments. A Smarter Way to Manage Logistics.</Heading>
                  <Rule />
                  <div className="mt-7 max-w-2xl space-y-4">
                    <Body>Your organization deserves more than a transportation provider. It deserves a logistics partner that understands your requirements, connects you with the right solutions, and keeps you informed along the way.</Body>
                    <Body>With Logical Links, freight brokerage, specialized transportation, delivery coordination and digital shipment visibility come together to support your business.</Body>
                    <p className="text-[15px] font-semibold leading-relaxed" style={{ color: C.accent }}>
                      Let&apos;s explore how Logical Links can make a difference in your operations. Schedule a meeting with our team and discover what a more connected logistics experience could look like for your organization.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMeetingOpen(true)}
                    className="group mt-7 inline-flex w-fit items-center gap-3 text-lg font-medium"
                    style={{ color: C.accent }}
                  >
                    <CalendarDays className="h-6 w-6" />
                    <span className="border-b-2 pb-0.5" style={{ borderColor: C.accent }}>Schedule a Meeting</span>
                    <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </Slide>
            </div>
          </div>

          {/* Footer bar */}
          <footer className="flex shrink-0 items-center justify-between gap-4 px-5 py-3 sm:px-8" style={{ background: C.footer }}>
            <div className="hidden h-8 w-24 sm:block" style={{ background: `linear-gradient(115deg, ${C.accent} 0 45%, transparent 45%)`, opacity: 0.55 }} aria-hidden />
            <div className="flex items-center gap-2" role="tablist" aria-label="Slides">
              {SLIDES.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={s.label}
                  onClick={() => go(i)}
                  className="h-2 rounded-full transition-all"
                  style={{ width: i === index ? 20 : 8, background: i === index ? "#E8A317" : "#D8CDB9" }}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => go(index - 1)}
                disabled={index === 0}
                aria-label="Previous"
                className="flex h-9 w-9 items-center justify-center rounded-full transition-opacity disabled:opacity-40"
                style={{ background: C.active, color: C.text }}
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => go(index + 1)}
                disabled={index === last}
                aria-label="Next"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white transition-opacity disabled:opacity-40"
                style={{ background: C.button }}
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </footer>
        </div>
      </div>

      <MeetingPanel open={meetingOpen} onClose={() => setMeetingOpen(false)} />
    </main>
  );
}
