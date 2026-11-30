import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { env } from "./env";
import { qrDataUrl } from "./qr";
import { signQrToken } from "./qr-token";
import { dateParts, formatEventTime } from "./utils";
import { venueLine } from "./tickets";
import type { BookingDetail } from "./services/bookings";

export const TICKET_SIZE = { width: 1080, height: 1350 } as const;

const INK = "#0A0A0A";
const BONE = "#F4F1EA";
const BLUE = "#2348C9";
const MUTED = "#5E5A52";

let fontPromise: Promise<Buffer> | null = null;
function bebas(): Promise<Buffer> {
  // satori reads ttf/otf/woff (not woff2)
  fontPromise ??= readFile(path.join(process.cwd(), "node_modules/@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff")).catch((e) => {
    fontPromise = null;
    throw e;
  });
  return fontPromise;
}

function clip(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
}

/** The downloadable race-bib ticket (1080×1350 PNG). Editorial: ink, bone, one brand blue. */
export async function renderTicketImage(d: BookingDetail, headers?: Record<string, string>): Promise<ImageResponse> {
  const { booking, event } = d;
  const [font, qr] = await Promise.all([bebas(), qrDataUrl(signQrToken(booking.code, env.qrSecret), 880)]);
  const dp = dateParts(event.startsAt);
  const title = clip(event.title.toUpperCase(), 40);
  const titleSize = title.length > 24 ? 104 : title.length > 14 ? 128 : 156;
  const runners = booking.quantity;
  const label = (text: string, color: string) => <div style={{ display: "flex", fontSize: 26, letterSpacing: 5, color }}>{text}</div>;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: INK, color: BONE, fontFamily: "Bebas Neue", padding: "56px 64px" }}>
        {/* masthead */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", borderBottom: `3px solid ${BONE}`, paddingBottom: 18 }}>
          <div style={{ display: "flex", fontSize: 84, lineHeight: 0.8, letterSpacing: 6, color: "#FFFFFF" }}>CHAL DOD</div>
          <div style={{ display: "flex", fontSize: 28, letterSpacing: 7, color: BONE, opacity: 0.75 }}>OFFICIAL RACE BIB</div>
        </div>

        <div style={{ display: "flex", fontSize: titleSize, lineHeight: 0.86, letterSpacing: 2, color: "#FFFFFF", marginTop: 34 }}>{title}</div>

        {/* blue info band */}
        <div style={{ display: "flex", background: BLUE, color: "#FFFFFF", marginTop: 34, padding: "26px 34px", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {label("DATE", "rgba(255,255,255,0.75)")}
            <div style={{ display: "flex", fontSize: 64, lineHeight: 1 }}>{`${dp.day} ${dp.month} ${dp.year}`}</div>
            <div style={{ display: "flex", fontSize: 30, letterSpacing: 3 }}>{dp.weekday}</div>
          </div>
          <div style={{ display: "flex", width: 3, background: "rgba(255,255,255,0.45)" }} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            {label("FLAG-OFF", "rgba(255,255,255,0.75)")}
            <div style={{ display: "flex", fontSize: 64, lineHeight: 1 }}>{formatEventTime(event.startsAt)}</div>
            <div style={{ display: "flex", fontSize: 30, letterSpacing: 3 }}>IST</div>
          </div>
          <div style={{ display: "flex", width: 3, background: "rgba(255,255,255,0.45)" }} />
          <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, width: 1 }}>
            {label("VENUE", "rgba(255,255,255,0.75)")}
            <div style={{ display: "flex", fontSize: 38, lineHeight: 1.05, letterSpacing: 1 }}>{clip(venueLine(event).toUpperCase(), 60)}</div>
          </div>
        </div>

        {/* bone ticket panel */}
        <div style={{ display: "flex", flexGrow: 1, background: BONE, color: INK, marginTop: 0, padding: "36px 34px", gap: 40, alignItems: "center" }}>
          <div style={{ display: "flex", background: "#FFFFFF", padding: 10, border: `4px solid ${INK}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} width={420} height={420} alt="" />
          </div>
          <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, width: 1, gap: 26 }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {label("BOOKING ID", MUTED)}
              <div style={{ display: "flex", fontSize: 74, lineHeight: 0.95, letterSpacing: 3, whiteSpace: "nowrap" }}>{booking.code}</div>
            </div>
            <div style={{ display: "flex", height: 3, background: INK }} />
            <div style={{ display: "flex", flexDirection: "column" }}>
              {label("LEAD RUNNER", MUTED)}
              <div style={{ display: "flex", fontSize: 54, lineHeight: 1 }}>{clip(booking.contactName.toUpperCase(), 20)}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {label("GROUP", MUTED)}
              <div style={{ display: "flex", fontSize: 54, lineHeight: 1 }}>{`${runners} ${runners === 1 ? "RUNNER" : "RUNNERS"}`}</div>
            </div>
          </div>
        </div>

        {/* footer */}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 26, fontSize: 30, letterSpacing: 5, color: BONE }}>
          <div style={{ display: "flex" }}>SHOW THIS AT CHECK-IN · ONE QR, WHOLE GROUP</div>
          <div style={{ display: "flex", color: "#FFFFFF" }}>@CHAL.DOD</div>
        </div>
      </div>
    ),
    {
      ...TICKET_SIZE,
      fonts: [{ name: "Bebas Neue", data: font, weight: 400, style: "normal" }],
      headers,
    },
  );
}
