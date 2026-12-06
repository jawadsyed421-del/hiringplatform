import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const font = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta" });
export const metadata: Metadata = { title: "Bench Board", description: "Upload your resume, see how well you match each job, tailor your resume truthfully and practise interviews." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable} suppressHydrationWarning>
      <body className="font-sans">{children}</body>
    </html>
  );
}
