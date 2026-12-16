import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./studio.css";
import { Analytics } from "@vercel/analytics/next";
import { Rail } from "@/components/studio/Rail";
import { WebsiteJsonLd } from "@/components/seo/JsonLd";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION } from "@/lib/site-config";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Make the shot. Skip the blank box.`,
    template: `%s — ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'AI prompt generator',
    'image prompts',
    'video prompts',
    'Nano Banana Pro',
    'GPT-Image-2',
    'Seedance',
    'Veo',
    'Kling',
    'HunyuanVideo',
    'Wan',
    'LTX-Video',
    'Mochi',
    'prompt engineering',
  ],
  authors: [{ name: 'James "DareDev256" Olusoga', url: 'https://tdotssolutionsz.com' }],
  creator: 'DareDev256',
  openGraph: {
    type: 'website',
    locale: 'en_CA',
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} — Make the shot. Skip the blank box.`,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  alternates: {
    canonical: SITE_URL,
  },
};

// Self-hosted (SIL OFL) so first paint does not wait on a third-party
// stylesheet, and the fallback is size-matched so text does not jump.
const interTight = localFont({
  src: "./fonts/inter-tight-latin-wght-normal.woff2",
  variable: "--font-inter-tight",
  weight: "100 900",
  display: "swap",
});
const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});
const jetbrains = localFont({
  src: "./fonts/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-jetbrains",
  weight: "100 800",
  display: "swap",
  preload: false,
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${interTight.variable} ${inter.variable} ${jetbrains.variable}`}>
      <head>
        <WebsiteJsonLd />
      </head>
      <body className="antialiased">
        <Rail />
        {children}
        {/* Vercel Web Analytics: cookieless page views per route, so we can
            see whether the swipe feed, remix and blur pages get used. */}
        <Analytics />
      </body>
    </html>
  );
}
