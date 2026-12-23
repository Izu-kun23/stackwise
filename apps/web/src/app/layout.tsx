import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { PhoneBar, Sidebar, TopBar } from "@/components/header";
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
          <Sidebar />
          <div className="lg:pl-60 print:pl-0 min-h-dvh flex flex-col">
            <PhoneBar />
            <TopBar />
            <main id="main" className="flex-1 flex flex-col">{children}</main>
            <footer className="no-print border-t mt-16">
              <p className="px-4 sm:px-8 py-6 text-soft text-[.93rem] max-w-[95ch]">Costs are planning estimates, not quotations. Check the provider&rsquo;s own page before you commit. Product names and marks belong to their owners.</p>
            </footer>
          </div>
        </Providers>
      </body>
    </html>
  );
}
