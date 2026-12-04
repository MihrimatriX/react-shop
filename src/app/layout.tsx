import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { JsonLd } from "@/components/JsonLd";
import { Layout } from "@/components/Layout";
import { Providers } from "@/components/Providers";
import { websiteJsonLd } from "@/lib/seo";
import { BASE_PATH, SITE_DESCRIPTION, SITE_LOCALE, SITE_NAME, siteUrl } from "@/lib/site";
import { CATEGORIES } from "@/server/catalog";
import "./globals.css";

const font = DM_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-sans" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${SITE_NAME} — Online Alışveriş`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "online alışveriş",
    "KapıdaMart",
    "elektronik",
    "moda",
    "süpermarket",
    "kampanya",
    "indirim",
  ],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "shopping",
  formatDetection: { telephone: false, email: false, address: false },
  icons: { icon: `${BASE_PATH}/favicon.svg` },
  manifest: "/manifest.webmanifest",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    url: "/",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — Online Alışveriş`,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — Online Alışveriş`,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f27a1a" },
    { media: "(prefers-color-scheme: dark)", color: "#16181d" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" className={font.variable} suppressHydrationWarning>
      <head>
        {/* Tema, ilk boyamadan önce uygulanır: karanlık modda beyaz yanıp sönme olmaz. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=JSON.parse(localStorage.getItem("kapidamart-local")||"{}").state?.theme;if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}`,
          }}
        />
      </head>
      <body>
        <JsonLd data={websiteJsonLd()} />
        <Providers>
          <Layout categories={CATEGORIES}>{children}</Layout>
        </Providers>
      </body>
    </html>
  );
}
