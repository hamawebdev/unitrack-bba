import "./global.css";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Providers } from "./providers";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: {
    default: "UniTrack",
    template: "%s | UniTrack",
  },
  description:
    "University Deployment & Module Tracking System — offline-first academic progress, delays, meetings, and reporting.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={cn(geist.variable, mono.variable)} suppressHydrationWarning>
      <body className="min-h-screen bg-background font-[family-name:var(--font-sans)] text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
