import type { Metadata, Viewport } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { APP_NAME } from "@/lib/constants";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const serif = Source_Serif_4({ variable: "--font-serif-display", subsets: ["latin"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: { default: `${APP_NAME} — Thesis Analysis & Virtual Defense`, template: `%s · ${APP_NAME}` },
  description:
    "Upload your thesis or capstone paper, get a chapter-by-chapter AI analysis, and rehearse your defense with a virtual panelist.",
};

export const viewport: Viewport = {
  themeColor: "#1d2f4c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable}`}>
      <body className="min-h-dvh">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
