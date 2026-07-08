import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "QRevents - Real-time QR Event Platform",
  description: "Seamless event organization, ticket purchasing, and live-updating check-in dashboard.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <Navbar />
        <main className="app-container">
          {children}
        </main>
      </body>
    </html>
  );
}
