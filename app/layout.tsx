import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Credit Health Coach",
  description: "A clear plan for improving credit health and understanding its home loan impact.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
