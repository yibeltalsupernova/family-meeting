import type { ReactNode } from "react";
import "./globals.css";
import Register from "./register";

export const metadata = { title: "ቤተሰብ ውይይት", manifest: "/manifest.json" };
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#1f6f4a" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="am">
      <body>
        <Register />
        {children}
      </body>
    </html>
  );
}
