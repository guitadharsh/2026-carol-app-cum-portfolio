import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Chilanka, EB_Garamond, Geist } from "next/font/google";
import "./globals.css";
import MusicBox from "@/components/music-box/MusicBox";
import ChellomAssistant from "@/components/chellom-ai/ChellomAssistant";
import SantaDance from "@/components/santa-dance/SantaDance";
import FloatingBar from "@/components/floating-bar/FloatingBar";
import { siteMetadata } from "./constants";
import SnowFall from "@/components/snow-fall/SnowFall"
import RestrictedWrapper from "@/components/restricted-module/page";

const garamond = EB_Garamond({ subsets: ["latin"], variable: "--font-eb-garamond" });
const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const malayalam = Chilanka({
  subsets: ["malayalam"],
  weight: "400",
  variable: "--font-chilanka",
});

export const metadata: Metadata = {
  ...siteMetadata,
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${garamond.variable} ${geist.variable} ${malayalam.variable}`}
    >

      {/* ✅ Google Analytics Scripts */}
      <Script
        src="https://www.googletagmanager.com/gtag/js?id=G-C4MZKRLXK0"
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'G-C4MZKRLXK0');
        `}
      </Script>

      <body className="relative min-h-screen overflow-x-clip">
        {children}
        <RestrictedWrapper restrictedKeys={['carol']}>
          <MusicBox />
          <FloatingBar />
          <SnowFall />
          <SantaDance />
        </RestrictedWrapper>
        {/* <ChellomAssistant /> */}
      </body>
    </html>
  );
}
