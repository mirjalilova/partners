import "./globals.css";
import type { Metadata } from "next";

import { LanguageProvider } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "Contract Flow — Shartnomalarni raqamli imzolash",
  description:
    "Shartnomalarni avtomatlashtirilgan boshqarish va elektron imzolash tizimi. Tayyor shablonga ma'lumotni avtomatik joylashtiring.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen font-sans">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
