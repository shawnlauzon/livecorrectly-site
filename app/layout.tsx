import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { PRODUCTION_URL } from "@/lib/site-url";
import { SITE_DESCRIPTION } from "@/lib/home-heading";

// Self-hosted (assets/fonts: Google Fonts' latin files, each a variable font
// covering every weight used): next/font/google downloads them during the
// build, and a failed download fails the whole Vercel build.
const fraunces = localFont({
  src: [
    { path: "../assets/fonts/Fraunces-latin.woff2", weight: "300 600", style: "normal" },
    { path: "../assets/fonts/Fraunces-Italic-latin.woff2", weight: "300 600", style: "italic" },
  ],
  variable: "--font-display",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

const karla = localFont({
  src: [
    { path: "../assets/fonts/Karla-latin.woff2", weight: "300 600", style: "normal" },
    { path: "../assets/fonts/Karla-Italic-latin.woff2", weight: "300 600", style: "italic" },
  ],
  variable: "--font-body",
  display: "swap",
});

const sourceSans = localFont({
  src: [
    { path: "../assets/fonts/SourceSans3-latin.woff2", weight: "400 600", style: "normal" },
    { path: "../assets/fonts/SourceSans3-Italic-latin.woff2", weight: "400 600", style: "italic" },
  ],
  variable: "--font-narrative",
  display: "swap",
});

export const metadata: Metadata = {
  // Makes link-preview image addresses absolute, which LinkedIn and others need
  metadataBase: new URL(PRODUCTION_URL),
  title: "Live Correctly — Human Design",
  description: SITE_DESCRIPTION,
  openGraph: {
    title: "You've tried it their way. Now do it yours",
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Live Correctly — Human Design",
    description: SITE_DESCRIPTION,
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${karla.variable} ${sourceSans.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
