import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sales Support Hub",
  description: "Platform Sales Support Greenchem",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
