"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, Check, ChevronDown, ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { api, type ApiResponse } from "@/lib/api";

const ACCENT = "#B8925A";
const BUTTON = "#BF985E";
const TEXT = "#283946";
const LINE = "#EBD8BA";

export const INTRO_SERVICES = [
  "Freight Brokerage",
  "Full Truckload (FTL)",
  "Less Than Truckload (LTL)",
  "Dedicated Freight",
  "Specialty and Heavy Transport",
  "Auto Transport",
  "Courier and Last-Mile Delivery",
  "Not Sure Yet – We'd Like to Discuss Our Requirements",
];

type Availability = { timezone: string; days: { date: string; times: { startsAt: string; label: string }[] }[] };

const EMPTY = { fullName: "", organization: "", position: "", email: "", phone: "" };

function dayParts(date: string) {
  const d = new Date(`${date}T12:00:00`);
  return {
    weekday: d.toLocaleDateString("en-CA", { weekday: "short" }),
    day: d.getDate(),
    month: d.toLocaleDateString("en-CA", { month: "short" }),
    long: d.toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" }),
  };
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const pad = (n: number) => String(n).padStart(2, "0");

// A real month calendar. Only days that still have open times can be chosen.
function MonthCalendar({ available, value, onSelect }: {
  available: string[]; value: string | null; onSelect: (date: string) => void;
}) {
  const open = new Set(available);
  const [fy, fm] = available[0].split("-").map(Number);
  const [ly, lm] = available[available.length - 1].split("-").map(Number);
  const [view, setView] = useState({ y: fy, m: fm - 1 });

  const firstWeekday = new Date(view.y, view.m, 1).getDay();
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const canPrev = view.y > fy || (view.y === fy && view.m > fm - 1);
  const canNext = view.y < ly || (view.y === ly && view.m < lm - 1);
  const step = (delta: number) => setView((v) => {
    const d = new Date(v.y, v.m + delta, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  return (
    <div className="rounded-lg border bg-white p-3" style={{ borderColor: LINE }}>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => step(-1)} disabled={!canPrev} aria-label="Previous month"
          className="rounded-md p-1.5 hover:bg-[#F9F4EB] disabled:opacity-30">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-sm font-semibold">
          {new Date(view.y, view.m, 1).toLocaleDateString("en-CA", { month: "long", year: "numeric" })}
        </p>
        <button type="button" onClick={() => step(1)} disabled={!canNext} aria-label="Next month"
          className="rounded-md p-1.5 hover:bg-[#F9F4EB] disabled:opacity-30">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="py-1 text-[11px] font-semibold uppercase tracking-wider" style={{ color: ACCENT }}>{w}</span>
        ))}
        {Array.from({ length: firstWeekday }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1;
          const key = `${view.y}-${pad(view.m + 1)}-${pad(day)}`;
          const isOpen = open.has(key);
          const on = key === value;
          return (
            <button
              key={key}
              type="button"
              disabled={!isOpen}
              onClick={() => onSelect(key)}
              aria-pressed={on}
              aria-label={isOpen ? `${key}, times available` : `${key}, unavailable`}
              className="h-9 rounded-md text-sm transition-colors disabled:cursor-not-allowed"
              style={{
                background: on ? ACCENT : isOpen ? "#F9F4EB" : "transparent",
                color: on ? "#fff" : isOpen ? TEXT : "#B7BEC4",
                fontWeight: isOpen ? 600 : 400,
              }}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-md border bg-white px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-[#9AA5AE] focus:border-[#B8925A]";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider" style={{ color: ACCENT }}>{label}</span>
      {children}
    </label>
  );
}

export function MeetingPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [services, setServices] = useState<string[]>([]);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ date: string; time: string } | null>(null);
  const servicesRef = useRef<HTMLDivElement>(null);

  const availability = useQuery({
    queryKey: ["intro-availability"],
    queryFn: () => api.get<ApiResponse<Availability>>("/api/v1/intro/availability"),
    enabled: open,
    staleTime: 0,
  });
  const days = availability.data?.data.days ?? [];
  const activeDate = date && days.some((d) => d.date === date) ? date : null;
  const times = days.find((d) => d.date === activeDate)?.times ?? [];

  const book = useMutation({
    mutationFn: () =>
      api.post<ApiResponse<{ date: string; time: string }>>("/api/v1/intro/meetings", {
        ...form, services, startsAt: slot,
      }),
    onSuccess: (res) => setDone(res.data),
    onError: (err: Error) => {
      setError(err.message);
      setSlot(null);
      qc.invalidateQueries({ queryKey: ["intro-availability"] });
    },
  });

  // Close the services dropdown on outside click; Esc closes the panel.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (servicesRef.current && !servicesRef.current.contains(e.target as Node)) setServicesOpen(false);
    }
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onClick); document.removeEventListener("keydown", onKey); };
  }, [onClose]);

  function reset() { setForm(EMPTY); setServices([]); setDate(null); setSlot(null); setError(null); setDone(null); }
  function close() { onClose(); if (done) setTimeout(reset, 400); }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!services.length) return setError("Please choose at least one service to discuss.");
    if (!slot) return setError("Please choose a date and time.");
    book.mutate();
  }

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      {/* Light scrim: the slide stays visible behind the panel. */}
      <div
        onClick={close}
        aria-hidden
        className={`fixed inset-0 z-40 bg-[#283946]/15 transition-opacity duration-300 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Schedule a meeting"
        inert={!open}
        className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l bg-[#FCFAF5] shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.22,0.8,0.28,1)] ${open ? "translate-x-0" : "translate-x-full"}`}
        style={{ borderColor: LINE, color: TEXT }}
      >
        <div className="flex items-start justify-between border-b px-6 py-5" style={{ borderColor: LINE, background: "#F9F4EB" }}>
          <div>
            <h3 className="text-xl font-bold">Schedule a Meeting</h3>
            <p className="mt-1 text-sm opacity-75">Choose a time that suits you. No account needed.</p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="rounded-full p-1.5 hover:bg-[#EBD8BA]">
            <X className="h-5 w-5" />
          </button>
        </div>

        {done ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: LINE }}>
              <CalendarCheck className="h-7 w-7" style={{ color: ACCENT }} />
            </span>
            <h4 className="mt-5 text-xl font-bold">Your meeting is confirmed</h4>
            <p className="mt-2 text-sm leading-relaxed">
              {done.date}<br />{done.time}
            </p>
            <p className="mt-4 text-sm opacity-75">A confirmation has been emailed to you. We look forward to speaking with you.</p>
            <button type="button" onClick={close} className="mt-6 rounded-md px-8 py-2.5 text-sm font-semibold text-white" style={{ background: BUTTON }}>
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <Field label="Full Name">
                <input required className={inputCls} style={{ borderColor: LINE }} value={form.fullName} onChange={set("fullName")} autoComplete="name" maxLength={200} />
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Organization">
                  <input required className={inputCls} style={{ borderColor: LINE }} value={form.organization} onChange={set("organization")} autoComplete="organization" maxLength={200} />
                </Field>
                <Field label="Position">
                  <input required className={inputCls} style={{ borderColor: LINE }} value={form.position} onChange={set("position")} autoComplete="organization-title" maxLength={200} />
                </Field>
              </div>
              <Field label="Business Email">
                <input required type="email" className={inputCls} style={{ borderColor: LINE }} value={form.email} onChange={set("email")} autoComplete="email" maxLength={320} />
              </Field>
              <Field label="Telephone Number">
                <input required type="tel" className={inputCls} style={{ borderColor: LINE }} value={form.phone} onChange={set("phone")} autoComplete="tel" minLength={5} maxLength={50} />
              </Field>

              <div ref={servicesRef} className="relative">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider" style={{ color: ACCENT }}>Services of Interest</span>
                <p className="mb-2 text-xs italic opacity-75">Which services would your organization like to discuss?</p>
                <button
                  type="button"
                  onClick={() => setServicesOpen((v) => !v)}
                  aria-expanded={servicesOpen}
                  className={`${inputCls} flex items-center justify-between text-left`}
                  style={{ borderColor: LINE }}
                >
                  <span className={`truncate ${services.length ? "" : "text-[#9AA5AE]"}`}>
                    {services.length ? `${services.length} selected` : "Select one or more"}
                  </span>
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${servicesOpen ? "rotate-180" : ""}`} />
                </button>
                {servicesOpen && (
                  <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-md border bg-white py-1 shadow-lg" style={{ borderColor: LINE }}>
                    {INTRO_SERVICES.map((s) => {
                      const on = services.includes(s);
                      return (
                        <li key={s}>
                          <button
                            type="button"
                            onClick={() => setServices((cur) => (on ? cur.filter((x) => x !== s) : [...cur, s]))}
                            className="flex w-full items-start gap-3 px-3 py-2 text-left text-sm hover:bg-[#F9F4EB]"
                          >
                            <span
                              className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                              style={{ borderColor: on ? ACCENT : "#C9CFD4", background: on ? ACCENT : "#fff" }}
                            >
                              {on && <Check className="h-3 w-3 text-white" />}
                            </span>
                            {s}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {services.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {services.map((s) => (
                      <span key={s} className="rounded-md px-2.5 py-1 text-xs" style={{ background: LINE }}>{s}</span>
                    ))}
                  </div>
                )}
              </div>

              {/* Live calendar */}
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider" style={{ color: ACCENT }}>Date &amp; Time</span>
                <p className="mb-3 text-xs opacity-75">Times are shown in Eastern Time (Toronto).</p>
                {availability.isLoading ? (
                  <div className="flex items-center gap-2 py-6 text-sm opacity-75"><Loader2 className="h-4 w-4 animate-spin" /> Loading available times…</div>
                ) : availability.isError ? (
                  <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">Available times could not be loaded. Please try again shortly.</p>
                ) : days.length === 0 ? (
                  <p className="text-sm opacity-75">There are no open times right now. Please check back soon or email us.</p>
                ) : (
                  <>
                    <MonthCalendar
                      available={days.map((d) => d.date)}
                      value={activeDate}
                      onSelect={(d) => { setDate(d); setSlot(null); }}
                    />
                    {activeDate ? (
                      <div className="mt-3">
                        <p className="mb-2 text-sm font-semibold">{dayParts(activeDate).long}</p>
                        <div className="grid grid-cols-3 gap-2">
                          {times.map((t) => {
                            const on = t.startsAt === slot;
                            return (
                              <button
                                key={t.startsAt}
                                type="button"
                                onClick={() => setSlot(t.startsAt)}
                                aria-pressed={on}
                                className="rounded-md border px-2 py-2 text-sm transition-colors"
                                style={{ borderColor: on ? ACCENT : LINE, background: on ? ACCENT : "#fff", color: on ? "#fff" : TEXT, fontWeight: on ? 600 : 400 }}
                              >
                                {t.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1 text-sm opacity-75">Choose a date to see the available times.</p>
                    )}
                  </>
                )}
              </div>

              {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            </div>

            <div className="border-t px-6 py-4" style={{ borderColor: LINE, background: "#F9F4EB" }}>
              <button
                type="submit"
                disabled={book.isPending}
                className="flex w-full items-center justify-center gap-2 rounded-md py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                style={{ background: BUTTON }}
              >
                {book.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Request Meeting
              </button>
            </div>
          </form>
        )}
      </aside>
    </>
  );
}
