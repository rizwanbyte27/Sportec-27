import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sportec 2027 — College Sports League",
  description: "Explore college sports, active rosters, and season leaderboards across the Sportec league.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
