import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { formatINR } from "@/lib/money";
import { getPublicEventBySlug } from "@/lib/services/events";
import { dateParts, formatEventTime } from "@/lib/utils";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Chal Dod run";

const BG: Record<string, string> = { volt: "#D4FF3A", flare: "#FF5A1F", bubble: "#FF8AD8", sky: "#7CC4FF" };

export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const e = await getPublicEventBySlug(slug);
  const font = await readFile(path.join(process.cwd(), "node_modules/@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff"));
  const title = e?.title ?? "Chal Dod";
  const d = e ? dateParts(e.startsAt) : null;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#FFF7E8", padding: 40, fontFamily: "Bebas" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", background: BG[e?.accent ?? "volt"] ?? BG.volt, border: "8px solid #0B0B0F", borderRadius: 32, boxShadow: "16px 16px 0 #0B0B0F", padding: 48, color: "#0B0B0F" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 48, letterSpacing: 2 }}>CHAL DOD · @CHAL.DOD</div>
            {d && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", background: "#FFF7E8", border: "6px solid #0B0B0F", borderRadius: 20, padding: "8px 24px" }}>
                <div style={{ fontSize: 32 }}>{d.month}</div>
                <div style={{ fontSize: 72, lineHeight: 1 }}>{d.day}</div>
              </div>
            )}
          </div>
          <div style={{ fontSize: title.length > 18 ? 120 : 160, lineHeight: 0.9 }}>{title.toUpperCase()}</div>
          <div style={{ display: "flex", gap: 24, fontSize: 44 }}>
            {e && <div style={{ background: "#0B0B0F", color: "#D4FF3A", padding: "6px 20px", borderRadius: 16 }}>{formatEventTime(e.startsAt)}</div>}
            {e?.categories.length ? <div style={{ background: "#FFF7E8", border: "5px solid #0B0B0F", padding: "2px 20px", borderRadius: 16 }}>{e.categories.map((c) => c.name).join(" · ")}</div> : null}
            {e?.fromPricePaise != null && <div style={{ background: "#FFF7E8", border: "5px solid #0B0B0F", padding: "2px 20px", borderRadius: 16 }}>{`FROM ${formatINR(e.fromPricePaise).replace("₹", "RS ")}`}</div>}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Bebas", data: font, style: "normal", weight: 400 }] },
  );
}
