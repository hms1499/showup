import type { Metadata, Viewport } from "next";
import { Reddit_Sans } from "next/font/google";
import { Suspense } from "react";
import { AccountProvider } from "@/components/Account";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { HomeMark } from "@/components/HomeMark";
import "./globals.css";

const reddit = Reddit_Sans({ variable: "--font-reddit", subsets: ["latin", "latin-ext", "vietnamese"] });

const description = "Put down a deposit to save your spot. Show up and get it back.";

export const metadata: Metadata = {
  title: { default: "ShowUp", template: "%s | ShowUp" },
  description,
  openGraph: { siteName: "ShowUp", description },
};

export const viewport: Viewport = { themeColor: "#f6f7f7" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={reddit.variable}>
      <body className="flex min-h-dvh flex-col">
        <AccountProvider>
          <Suspense fallback={null}><HomeMark /></Suspense>
          <Header />
          {children}
          <Footer />
        </AccountProvider>
      </body>
    </html>
  );
}
