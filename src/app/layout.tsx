import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JuryFlow",
  description:
    "From scattered submissions to confident decisions. An intelligent operating system for competition evaluation.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
