"use client";

import dynamic from "next/dynamic";
import { AlertOctagon, Camera, CameraOff, Check, CheckCircle2, Loader2, LogOut, RefreshCw, ScanLine, Search, SwitchCamera, TriangleAlert, Users, XOctagon } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { IDetectedBarcode, IScannerError } from "@yudiel/react-qr-scanner";
import { Select } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import type { CheckinResponse, ScanAttendee, ScanEvent, SearchResult, StatsResponse, VerifyResponse } from "@/lib/scan";
import { feedback, primeAudio } from "./feedback";

const QrScanner = dynamic(() => import("@yudiel/react-qr-scanner").then((m) => m.Scanner), {
  ssr: false,
  loading: () => (
    <div className="grid size-full place-items-center bg-ink text-paper">
      <Loader2 className="size-10 animate-spin" aria-label="Starting camera" />
    </div>
  ),
});

const DEBOUNCE_MS = 3000;

type Screen =
  | { type: "verify"; data: VerifyResponse }
  | { type: "done"; data: CheckinResponse }
  | { type: "error"; message: string; token?: string };

const istTime = (iso: string) => new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date(iso));
const istDate = (iso: string) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...init?.headers }, cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.status === 401) {
    window.location.assign(new URL("/scan/login", window.location.origin));
    throw new Error("Signed out. Please sign in again.");
  }
  if (!res.ok) throw new Error(body.error || `Something went wrong (${res.status}).`);
  return body;
}

export function ScannerApp({ events, userName, fixedEvent }: { events: ScanEvent[]; userName: string; fixedEvent: boolean }) {
  const [eventId, setEventId] = useState(events[0]?.id ?? "");
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [mode, setMode] = useState<"camera" | "search">("camera");
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [screen, setScreen] = useState<Screen | null>(null);
  const last = useRef<{ value: string; at: number }>({ value: "", at: 0 });
  const busyRef = useRef(false);
  const event = events.find((e) => e.id === eventId);
  const eventSelectId = useId();

  const loadStats = useCallback(async (id: string) => {
    if (!id) return;
    try {
      setStats(await api<StatsResponse>(`/api/scan/stats?eventId=${encodeURIComponent(id)}`));
    } catch {
      /* keep last known numbers */
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void loadStats(eventId), 0);
    const t = window.setInterval(() => void loadStats(eventId), 15_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [eventId, loadStats]);

  const verify = useCallback(
    async (token: string) => {
      if (busyRef.current || !eventId) return;
      busyRef.current = true;
      setBusy(true);
      try {
        const data = await api<VerifyResponse>("/api/scan/verify", { method: "POST", body: JSON.stringify({ token, eventId }) });
        setScreen({ type: "verify", data });
        feedback(data.result === "valid" ? "ok" : data.result === "already" ? "warn" : "error");
      } catch (e) {
        setScreen({ type: "error", message: e instanceof Error ? e.message : "Network error", token });
        feedback("error");
      } finally {
        busyRef.current = false;
        setBusy(false);
        void loadStats(eventId);
      }
    },
    [eventId, loadStats],
  );

  const onScan = useCallback(
    (codes: IDetectedBarcode[]) => {
      const value = codes.find((c) => c.rawValue)?.rawValue;
      if (!value || screen) return;
      const now = Date.now();
      if (value === last.current.value && now - last.current.at < DEBOUNCE_MS) return;
      last.current = { value, at: now };
      void verify(value);
    },
    [screen, verify],
  );

  const onCameraError = useCallback((e: IScannerError) => {
    const msg: Partial<Record<IScannerError["kind"], string>> = {
      "permission-denied": "Camera access is blocked. Allow it in your browser's site settings, then reload. You can still use Search.",
      "no-camera": "No camera found on this device. Use Search instead.",
      "in-use": "The camera is being used by another app. Close it and try again.",
      "insecure-context": "The camera only works over HTTPS.",
      unsupported: "This browser can't scan QR codes. Try Chrome or Safari, or use Search.",
      overconstrained: "This camera isn't available. Try switching cameras.",
    };
    setCameraError(msg[e.kind] ?? "Couldn't start the camera. Try again or use Search.");
  }, []);

  const scanNext = useCallback(() => {
    last.current = { ...last.current, at: Date.now() };
    setScreen(null);
  }, []);

  const doCheckin = useCallback(
    async (bookingId: string, attendeeIds: string[]) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      try {
        const data = await api<CheckinResponse>("/api/scan/checkin", { method: "POST", body: JSON.stringify({ bookingId, eventId, attendeeIds }) });
        setScreen({ type: "done", data });
        feedback("ok");
      } catch (e) {
        setScreen({ type: "error", message: e instanceof Error ? e.message : "Network error" });
        feedback("error");
      } finally {
        busyRef.current = false;
        setBusy(false);
        void loadStats(eventId);
      }
    },
    [eventId, loadStats],
  );

  if (!events.length) {
    return (
      <Shell userName={userName}>
        <div className="brutal mt-6 bg-card p-6 text-center">
          <h1 className="text-5xl">No events to scan</h1>
          <p className="mt-2 text-muted-foreground">You aren&apos;t assigned to any event yet. Ask an admin to add you to tonight&apos;s run.</p>
        </div>
      </Shell>
    );
  }

  const pct = stats && stats.total ? Math.min(100, Math.round((stats.checkedIn / stats.total) * 100)) : 0;

  return (
    <Shell userName={userName}>
      <section aria-label="Event" className="space-y-3">
        {fixedEvent || events.length === 1 ? (
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Scanning for</p>
            <h1 className="text-4xl leading-none">{event?.title}</h1>
            {event && <p className="text-sm text-muted-foreground">{istDate(event.startsAt)} · {istTime(event.startsAt)} · {event.venueName}</p>}
          </div>
        ) : (
          <div>
            <label htmlFor={eventSelectId} className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Scanning for
            </label>
            <Select id={eventSelectId} value={eventId} onChange={(e) => { setEventId(e.target.value); setStats(null); }} className="font-semibold">
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} · {istDate(e.startsAt)}
                </option>
              ))}
            </Select>
          </div>
        )}

        <div className="brutal-sm bg-card p-3" aria-live="polite">
          <div className="flex items-end justify-between gap-2">
            <p className="flex items-center gap-2 font-bold">
              <Users className="size-5" aria-hidden /> Checked in
            </p>
            <p className="font-display text-4xl leading-none tabular-nums">
              {stats ? stats.checkedIn : "–"}
              <span className="text-2xl text-muted-foreground"> / {stats ? stats.total : "–"}</span>
            </p>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-sm border-2 border-border bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Check-in progress">
            <div className="h-full bg-volt transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="Check-in method">
        <ModeButton active={mode === "camera"} onClick={() => { primeAudio(); setMode("camera"); }} icon={<Camera />} label="Camera" />
        <ModeButton active={mode === "search"} onClick={() => { primeAudio(); setMode("search"); }} icon={<Search />} label="Search" />
      </div>

      {mode === "camera" ? (
        <section aria-label="Camera scanner" className="mt-4">
          <div className="brutal relative mx-auto aspect-square w-full max-w-md overflow-hidden bg-ink">
            {cameraError ? (
              <div className="grid size-full place-items-center p-6 text-center text-paper">
                <div>
                  <CameraOff className="mx-auto size-12" aria-hidden />
                  <p className="mt-3 font-semibold">{cameraError}</p>
                  <button type="button" onClick={() => setCameraError(null)} className="press mt-4 inline-flex h-12 items-center gap-2 rounded-md border-2 border-paper bg-volt px-5 font-display text-xl text-ink">
                    <RefreshCw className="size-5" aria-hidden /> Try again
                  </button>
                </div>
              </div>
            ) : (
              <QrScanner
                onScan={onScan}
                onError={onCameraError}
                constraints={{ facingMode: facing }}
                formats={["qr_code"]}
                paused={!!screen || busy}
                allowMultiple
                scanDelay={800}
                sound={false}
                components={{ finder: true, torch: true }}
                styles={{ container: { width: "100%", height: "100%", aspectRatio: "1 / 1" } }}
              />
            )}
            {busy && (
              <div className="absolute inset-0 grid place-items-center bg-ink/60 text-paper" role="status">
                <Loader2 className="size-12 animate-spin" aria-hidden />
                <span className="sr-only">Checking ticket…</span>
              </div>
            )}
          </div>
          <div className="mx-auto mt-3 flex max-w-md items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <ScanLine className="size-5 shrink-0" aria-hidden /> Point at the runner&apos;s QR
            </p>
            <button
              type="button"
              onClick={() => { setCameraError(null); setFacing((f) => (f === "environment" ? "user" : "environment")); }}
              className="press inline-flex h-11 shrink-0 items-center gap-2 rounded-md border-2 border-border bg-card px-3 font-display text-lg shadow-brutal-sm"
            >
              <SwitchCamera className="size-5" aria-hidden /> {facing === "environment" ? "Front" : "Rear"} cam
            </button>
          </div>
        </section>
      ) : (
        <SearchPanel eventId={eventId} onPick={verify} busy={busy} />
      )}

      {screen && <ResultScreen screen={screen} busy={busy} onNext={scanNext} onCheckin={doCheckin} onRetry={verify} />}
    </Shell>
  );
}

function Shell({ userName, children }: { userName: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b-[3px] border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-lg items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-md border-2 border-border bg-ink font-display text-xl text-paper">CD</span>
            <div className="min-w-0">
              <p className="font-display text-2xl leading-none">SCANNER</p>
              <p className="truncate text-xs font-semibold text-muted-foreground">{userName || "Volunteer"}</p>
            </div>
          </div>
          <form action="/scan/logout" method="post">
            <button type="submit" className="press inline-flex h-11 items-center gap-2 rounded-md border-2 border-border bg-card px-3 font-display text-lg shadow-brutal-sm">
              <LogOut className="size-5" aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-lg px-4 pb-16 pt-4">
        {children}
      </main>
    </div>
  );
}

function ModeButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2 rounded-md border-2 font-display text-xl tracking-wide transition [&_svg]:size-5",
        active ? "border-ink bg-volt text-ink shadow-brutal-sm" : "border-border bg-card text-card-foreground",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

/* ───────────────────────── manual search ───────────────────────── */

function SearchPanel({ eventId, onPick, busy }: { eventId: string; onPick: (token: string) => void; busy: boolean }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ q: string; items: SearchResult[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const inputId = useId();
  const term = q.trim();

  useEffect(() => {
    if (term.length < 2) return;
    const ctl = new AbortController();
    const t = window.setTimeout(async () => {
      setLoading(true);
      try {
        const r = await api<{ results: SearchResult[] }>(`/api/scan/search?eventId=${encodeURIComponent(eventId)}&q=${encodeURIComponent(term)}`, { signal: ctl.signal });
        setResults({ q: term, items: r.results });
        setError(null);
      } catch (e) {
        if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : "Search failed");
      } finally {
        if (!ctl.signal.aborted) setLoading(false);
      }
    }, 280);
    return () => {
      ctl.abort();
      window.clearTimeout(t);
    };
  }, [term, eventId]);

  const show = term.length >= 2 && results;
  return (
    <section aria-label="Find a runner" className="mt-4">
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-bold uppercase tracking-wide">
        Runner name or booking ID
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          id={inputId}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="e.g. Asha or CHD-7K2M"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="h-14 w-full rounded-md border-2 border-border bg-card pl-11 pr-11 text-lg text-card-foreground shadow-brutal-sm placeholder:text-muted-foreground/80 focus:shadow-brutal focus-visible:outline-none"
          aria-describedby={`${inputId}-hint`}
        />
        {loading && <Loader2 className="absolute right-3 top-1/2 size-5 -translate-y-1/2 animate-spin" aria-hidden />}
      </div>
      <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-muted-foreground">
        Type at least 2 letters. Only confirmed bookings for this event show up.
      </p>
      {error && <p role="alert" className="mt-3 rounded-md border-2 border-ink bg-danger-bg p-3 font-semibold text-ink">{error}</p>}
      <div aria-live="polite" className="mt-4 space-y-3">
        {show && results.items.length === 0 && <p className="rounded-md border-2 border-dashed border-border p-4 text-center text-muted-foreground">No confirmed runner matches “{results.q}”.</p>}
        {show &&
          results.items.map((r) => {
            const allIn = r.matches.every((m) => m.checkedIn);
            return (
              <button
                key={r.code}
                type="button"
                disabled={busy}
                onClick={() => onPick(r.token)}
                className="press brutal-sm block w-full bg-card p-3 text-left disabled:opacity-60"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-display text-2xl tracking-wide">{r.code}</span>
                  <span className="text-sm font-semibold text-muted-foreground">
                    {r.quantity} {r.quantity === 1 ? "runner" : "runners"}
                  </span>
                </span>
                <span className="block text-sm text-muted-foreground">Lead: {r.leadName}</span>
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {r.matches.map((m, i) => (
                    <span key={i} className={cn("inline-flex items-center gap-1 rounded-sm border-2 border-ink px-2.5 py-0.5 text-sm font-semibold text-ink", m.checkedIn ? "bg-success-bg" : "bg-sky")}>
                      {m.checkedIn && <Check className="size-3.5" aria-hidden />}
                      {m.fullName} · {m.categoryName}
                      {m.checkedIn && <span className="sr-only"> (checked in)</span>}
                    </span>
                  ))}
                </span>
                {allIn && <span className="mt-1 block text-xs font-bold uppercase tracking-wider text-success">Matched runners already in</span>}
              </button>
            );
          })}
      </div>
    </section>
  );
}

/* ───────────────────────── result screens ───────────────────────── */

function ResultScreen({
  screen,
  busy,
  onNext,
  onCheckin,
  onRetry,
}: {
  screen: Screen;
  busy: boolean;
  onNext: () => void;
  onCheckin: (bookingId: string, attendeeIds: string[]) => void;
  onRetry: (token: string) => void;
}) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onNext();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onNext]);

  let tone = "bg-danger-bg";
  let body: React.ReactNode;
  if (screen.type === "error") {
    body = (
      <Frame titleId={titleId} icon={<AlertOctagon />} title="Couldn't check" onNext={onNext} extra={screen.token ? <OutlineBtn onClick={() => onRetry(screen.token!)} disabled={busy}><RefreshCw aria-hidden /> Try again</OutlineBtn> : null}>
        <p className="text-2xl font-bold leading-tight">{screen.message}</p>
        <p className="mt-2 text-lg">Check your connection, or search for the runner by name.</p>
      </Frame>
    );
  } else if (screen.type === "done") {
    tone = "bg-success-bg";
    const { data } = screen;
    const inCount = data.attendees.filter((a) => a.checkedInAt).length;
    const left = data.attendees.length - inCount;
    body = (
      <Frame titleId={titleId} icon={<CheckCircle2 />} title="Checked in" onNext={onNext} primaryNext>
        <p className="font-display text-[clamp(3.5rem,18vw,5.5rem)] leading-[0.85]">
          {inCount} of {data.attendees.length} in
        </p>
        <p className="mt-1 text-xl font-bold">{data.booking.leadName} · {data.booking.code}</p>
        {left > 0 && <p className="mt-3 rounded-md border-2 border-ink bg-warning-bg p-3 text-lg font-semibold">{left} still to arrive. Scan the same QR when they get here.</p>}
        <AttendeeList attendees={data.attendees} />
      </Frame>
    );
  } else {
    const { data } = screen;
    if (data.result === "invalid") {
      body = (
        <Frame titleId={titleId} icon={<XOctagon />} title="Invalid QR" onNext={onNext} primaryNext>
          <p className="text-[clamp(1.75rem,8vw,2.5rem)] font-extrabold leading-tight">{data.reason}</p>
          {data.booking && (
            <p className="mt-3 text-xl font-semibold">
              {data.booking.code}
              {data.booking.leadName ? ` · ${data.booking.leadName}` : ""}
            </p>
          )}
          <p className="mt-4 text-lg">Don&apos;t let them in. Send them to the help desk.</p>
        </Frame>
      );
    } else if (data.result === "already") {
      tone = "bg-warning-bg";
      const latest = [...data.attendees].filter((a) => a.checkedInAt).sort((a, b) => (b.checkedInAt! > a.checkedInAt! ? 1 : -1))[0];
      body = (
        <Frame titleId={titleId} icon={<TriangleAlert />} title="Already checked in" onNext={onNext} primaryNext>
          {latest && (
            <p className="text-[clamp(1.75rem,8vw,2.5rem)] font-extrabold leading-tight">
              Already checked in at {istTime(latest.checkedInAt!)} by {latest.checkedInBy || "a volunteer"}
            </p>
          )}
          <p className="mt-3 text-xl font-semibold">
            {data.booking?.leadName} · {data.booking?.code} · {data.attendees.length} {data.attendees.length === 1 ? "person" : "people"}
          </p>
          <AttendeeList attendees={data.attendees} />
        </Frame>
      );
    } else {
      tone = "bg-success-bg";
      body = <ValidScreen key={data.booking!.id} data={data} titleId={titleId} busy={busy} onNext={onNext} onCheckin={onCheckin} />;
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby={titleId} className={cn("fixed inset-0 z-50 flex flex-col text-ink", tone)}>
      {body}
    </div>
  );
}

function Frame({
  titleId,
  icon,
  title,
  children,
  onNext,
  primaryNext,
  extra,
  actions,
}: {
  titleId: string;
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  onNext: () => void;
  primaryNext?: boolean;
  extra?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-lg px-5 pb-6 pt-8">
          <div className="flex items-center gap-3">
            <span className="grid size-16 shrink-0 place-items-center rounded-md border-2 border-ink bg-white [&_svg]:size-9">{icon}</span>
            <h2 id={titleId} className="text-[clamp(3rem,15vw,4.75rem)] leading-[0.85]">
              {title}
            </h2>
          </div>
          <div className="mt-5">{children}</div>
        </div>
      </div>
      <div className="border-t-[3px] border-ink bg-white/50">
        <div className="mx-auto flex w-full max-w-lg flex-col gap-3 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {actions}
          {extra}
          {primaryNext ? (
            <button type="button" autoFocus onClick={onNext} className="press inline-flex h-16 w-full items-center justify-center gap-2 rounded-md border-2 border-ink bg-ink font-display text-3xl tracking-wide text-paper shadow-[4px_4px_0_#0b0b0f]">
              <ScanLine className="size-7" aria-hidden /> Scan next
            </button>
          ) : (
            <OutlineBtn onClick={onNext}>
              <ScanLine aria-hidden /> Scan next
            </OutlineBtn>
          )}
        </div>
      </div>
    </>
  );
}

function OutlineBtn({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="press inline-flex h-14 w-full items-center justify-center gap-2 rounded-md border-2 border-ink bg-white font-display text-2xl tracking-wide text-ink shadow-[4px_4px_0_#0b0b0f] disabled:opacity-60 [&_svg]:size-6"
    >
      {children}
    </button>
  );
}

function AttendeeList({ attendees }: { attendees: ScanAttendee[] }) {
  return (
    <ul className="mt-4 divide-y-2 divide-ink/20 overflow-hidden rounded-md border-2 border-ink bg-white">
      {attendees.map((a) => (
        <li key={a.id} className="flex min-h-14 items-center gap-3 px-3 py-2">
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-sm border-2 border-ink", a.checkedInAt ? "bg-success-bg" : "bg-white")}>
            {a.checkedInAt && <Check className="size-4" aria-hidden />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-bold">{a.fullName}</span>
            <span className="block text-sm font-semibold text-ink/75">
              {a.categoryName}
              {a.checkedInAt ? ` · in at ${istTime(a.checkedInAt)}${a.checkedInBy ? ` by ${a.checkedInBy}` : ""}` : " · not in yet"}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function ValidScreen({
  data,
  titleId,
  busy,
  onNext,
  onCheckin,
}: {
  data: VerifyResponse;
  titleId: string;
  busy: boolean;
  onNext: () => void;
  onCheckin: (bookingId: string, attendeeIds: string[]) => void;
}) {
  const pending = data.attendees.filter((a) => !a.checkedInAt);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(pending.map((a) => a.id)));
  const already = data.attendees.length - pending.length;
  const n = selected.size;
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Frame
      titleId={titleId}
      icon={<CheckCircle2 />}
      title="Valid"
      onNext={onNext}
      actions={
        <button
          type="button"
          autoFocus
          disabled={busy || n === 0}
          onClick={() => onCheckin(data.booking!.id, [...selected])}
          className="press inline-flex h-16 w-full items-center justify-center gap-2 rounded-md border-2 border-ink bg-ink font-display text-3xl tracking-wide text-paper shadow-[4px_4px_0_#0b0b0f] disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-7 animate-spin" aria-hidden /> : <Check className="size-7" aria-hidden />}
          {n === 0 ? "Select runners" : `Check in ${n}`}
        </button>
      }
    >
      <p className="text-2xl font-bold leading-tight">{data.booking?.leadName}</p>
      <p className="font-display text-[clamp(4rem,22vw,6.5rem)] leading-[0.85]">
        {data.attendees.length} {data.attendees.length === 1 ? "person" : "people"}
      </p>
      <p className="mt-1 text-lg font-semibold">{data.booking?.code}</p>
      {already > 0 && <p className="mt-3 rounded-md border-2 border-ink bg-warning-bg p-3 text-lg font-semibold">{already} already checked in. Tick who&apos;s here now.</p>}

      <fieldset className="mt-4">
        <legend className="sr-only">Runners to check in</legend>
        <ul className="divide-y-2 divide-ink/20 overflow-hidden rounded-md border-2 border-ink bg-white">
          {data.attendees.map((a) => {
            const done = !!a.checkedInAt;
            const id = `att-${a.id}`;
            return (
              <li key={a.id}>
                <label htmlFor={id} className={cn("flex min-h-16 items-center gap-3 px-3 py-2", done ? "cursor-default bg-ink/5" : "cursor-pointer")}>
                  <input
                    id={id}
                    type="checkbox"
                    className="size-7 shrink-0 accent-ink"
                    checked={done || selected.has(a.id)}
                    disabled={done || busy}
                    onChange={() => toggle(a.id)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xl font-bold">{a.fullName}</span>
                    {done && (
                      <span className="block text-sm font-semibold text-ink/75">
                        In at {istTime(a.checkedInAt!)}
                        {a.checkedInBy ? ` by ${a.checkedInBy}` : ""}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 rounded-sm border-2 border-ink bg-sky px-2.5 py-0.5 font-display text-lg">{a.categoryName}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
    </Frame>
  );
}
