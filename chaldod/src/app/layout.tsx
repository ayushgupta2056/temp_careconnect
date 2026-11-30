import type { Metadata, Viewport } from "next";
import "@fontsource/bebas-neue/400.css";
import "@fontsource-variable/source-sans-3/index.css";
import "./globals.css";
import { Providers } from "@/components/providers";

const APP_URL = (process.env.APP_URL ?? process.env.RENDER_EXTERNAL_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: { default: "Chal Dod: Run Club", template: "%s · Chal Dod" },
  description: "Book your spot at the next Chal Dod community run. 3K, 4K, 5K, every pace welcome. @chal.dod",
  applicationName: "Chal Dod",
  openGraph: { type: "website", siteName: "Chal Dod", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  other: { "instagram:site": "@chal.dod" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fff7e8" },
    { media: "(prefers-color-scheme: dark)", color: "#111114" },
  ],
};

// Sets data-theme before paint (no flash). Stored choice wins, else system preference.
const themeScript = `(function(){try{var t=localStorage.getItem('cd-theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='light'}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:border-[3px] focus:border-ink focus:bg-volt focus:px-4 focus:py-2 focus:font-bold focus:text-ink">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
