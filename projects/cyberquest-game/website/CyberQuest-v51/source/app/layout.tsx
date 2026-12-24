import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CyberQuest · Tokyo — Сенім ұрылары",
  description: "Неон Токио. Үш өлшемді қала. Киберқауіпсіздік миссиялары.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="kk">
      <body className="antialiased">{children}</body>
    </html>
  );
}
