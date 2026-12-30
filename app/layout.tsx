import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { BRAND, DEMO_COMPANY } from "@/content/brand";
import "./globals.css";

const geist = Geist({
  subsets: ["latin", "latin-ext"],
  variable: "--font-geist",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin", "latin-ext"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#0e1413",
  width: "device-width",
  initialScale: 1,
};

const DESCRIPTION =
  `${BRAND.tagline}: összefogja az új munkatárs indulásához szükséges feladatokat, ` +
  "jogosultságokat, eszközöket és tudásanyagot, és időben jelzi, ha valami hiányzik.";

export const metadata: Metadata = {
  metadataBase: new URL("https://onboardflow.example"),
  title: {
    default: `${BRAND.product} — ${BRAND.tagline}`,
    template: `%s — ${BRAND.product}`,
  },
  description: DESCRIPTION,
  applicationName: BRAND.product,
  alternates: { canonical: "/" },
  // Bemutató: az indexelést nem kérjük.
  robots: { index: false, follow: true },
  openGraph: {
    type: "website",
    locale: "hu_HU",
    siteName: BRAND.product,
    title: `${BRAND.product} — ${BRAND.tagline}`,
    description: DESCRIPTION,
  },
  other: { "demo-company": DEMO_COMPANY.name },
};

const themeScript = `(function(){try{var t=localStorage.getItem('of-theme');if(t!=='light'&&t!=='dark')t='dark';document.documentElement.setAttribute('data-theme',t);}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="hu"
      data-theme="dark"
      suppressHydrationWarning
      className={`${geist.variable} ${geistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
