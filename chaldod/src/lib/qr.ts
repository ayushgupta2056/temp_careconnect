import "server-only";
import QRCode from "qrcode";

const OPTS = {
  errorCorrectionLevel: "M" as const,
  margin: 2,
  color: { dark: "#0B0B0F", light: "#FFFFFF" },
};

/** PNG data URL, for inline <img> on server-rendered pages and next/og. */
export function qrDataUrl(text: string, size = 512): Promise<string> {
  return QRCode.toDataURL(text, { ...OPTS, type: "image/png", width: size });
}

/** Raw PNG bytes, for downloads and email attachments. */
export function qrPngBuffer(text: string, size = 600): Promise<Buffer> {
  return QRCode.toBuffer(text, { ...OPTS, type: "png", width: size });
}
