import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rude Cricket — Local Cricket Live",
  description: "Live scores, tournaments, teams and players for local cricket"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
