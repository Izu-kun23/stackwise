import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Providers } from "@/components/providers";
import "./globals.css";

const body = Geist({ subsets: ["latin"], variable: "--font-body" });
const code = Geist_Mono({ subsets: ["latin"], variable: "--font-code" });

export const metadata: Metadata = {
  title: { default: "Stackwise: find the right stack before writing your first line of code", template: "%s | Stackwise" },
  description: "Describe a software project in plain words. Get a free stack and a paid stack that fit it, with running costs, an architecture diagram and a build plan.",
};
export const viewport: Viewport = { themeColor: "#0a0a0a" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={`${body.variable} ${code.variable}`}>
      <body>
        <Providers>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:m-2 focus:btn">Skip to the content</a>
          <div className="min-h-dvh flex flex-col">
            <Header />
            <main id="main" className="flex-1 flex flex-col">{children}</main>
            <Footer />
          </div>
        </Providers>
      </body>
    </html>
  );
}
