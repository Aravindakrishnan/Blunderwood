import type { Metadata, Viewport } from "next";
import { Geist_Mono, Manrope } from "next/font/google";
import localFont from "next/font/local";
import { themeScript } from "@/ui/theme";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });
/** For one word in a headline, never for text. */
const pixel = localFont({ src: "../fonts/pixelify-sans-latin.woff2", weight: "400 700", variable: "--font-pixel" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  // Link previews need the public address for their picture. Netlify gives it as URL.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "http://localhost:2180"),
  title: "Blunderwood: every game you lost is a puzzle",
  description: "Give your chess.com name. Blunderwood finds the move that lost each game, shows the habit behind it, and makes puzzles from your own positions.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${manrope.variable} ${geistMono.variable} ${pixel.variable} h-full antialiased`}>
      <head>
        {/* Black unless you chose another. Applies the theme before first paint, so the page never flashes the wrong one. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      {/* Browser extensions add their own attributes to <body> before React starts; that is not our mistake to report. */}
      <body className="min-h-full" suppressHydrationWarning>{children}</body>
    </html>
  );
}
