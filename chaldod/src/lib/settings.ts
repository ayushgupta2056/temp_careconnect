import { z } from "zod";
import type { FeeSettings } from "./pricing";

export const settingsSchema = z.object({
  convenienceFee: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("none") }),
    z.object({ mode: z.literal("flat"), flatPaise: z.number().int().min(0).max(1_000_000), per: z.enum(["booking", "attendee"]) }),
    z.object({ mode: z.literal("percent"), percentBps: z.number().int().min(0).max(5000) }),
  ]),
  gst: z.object({ enabled: z.boolean(), rateBps: z.number().int().min(0).max(2800), scope: z.enum(["fees", "all"]) }),
  gateway: z.object({ payer: z.enum(["user", "club"]), rateBps: z.number().int().min(0).max(1000), gstOnFeeBps: z.number().int().min(0).max(2800) }),
  supportEmail: z.string().email(),
  supportPhone: z.string().max(20).default(""),
  gstin: z.string().max(20).default(""),
  /** Show live seat counts ("120 spots left", fill bars) on the public site. */
  showSpotsLeft: z.boolean().default(false),
});

export type AppSettings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: AppSettings = {
  convenienceFee: { mode: "none" },
  gst: { enabled: false, rateBps: 1800, scope: "fees" },
  gateway: { payer: "club", rateBps: 200, gstOnFeeBps: 1800 },
  supportEmail: "hello@chaldod.example",
  supportPhone: "",
  gstin: "",
  showSpotsLeft: false,
};

export function toFeeSettings(s: AppSettings): FeeSettings {
  return { convenienceFee: s.convenienceFee, gst: s.gst, gateway: s.gateway };
}
