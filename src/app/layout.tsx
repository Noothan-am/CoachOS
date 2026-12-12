import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CoachStoreProvider } from "@/context/CoachStore";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "CoachOS — Creator Client Management Platform",
  description:
    "Universal coaching & client tracking platform built for fitness content creators and scalable to any coaching niche.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <CoachStoreProvider>
          <AppShell>{children}</AppShell>
        </CoachStoreProvider>
      </body>
    </html>
  );
}
