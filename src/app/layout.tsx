import type { Metadata } from "next";
import { Suspense } from "react";
import { Outfit } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

const outfit = Outfit({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "QRevents - Real-time QR Event Platform",
  description: "Seamless event organization, ticket purchasing, and live-updating check-in dashboard.",
  icons: [{ rel: "icon", url: "/favicon.svg", type: "image/svg+xml" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
      <html lang="en" className={outfit.variable}>
      <body>
        <Suspense fallback={<header className="nav-header"><div className="nav-container"><span style={{ fontWeight: 700, fontSize: "1.2rem", color: "var(--primary)" }}>QRevents</span></div></header>}>
          <Navbar />
        </Suspense>
        <main className="app-container">
          {children}
        </main>
      </body>
    </html>
  );
}
