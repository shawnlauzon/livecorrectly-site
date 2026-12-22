import type { Metadata } from "next";
import { Fraunces, Karla, Source_Sans_3 } from "next/font/google";
import "./globals.css";
import { PRODUCTION_URL } from "@/lib/site-url";
import { SITE_DESCRIPTION } from "@/lib/home-heading";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["300", "400", "600"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const karla = Karla({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-body",
  display: "swap",
});

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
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
