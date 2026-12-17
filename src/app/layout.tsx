import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import { AccountProvider } from "@/components/Account";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin", "latin-ext"], axes: ["opsz"] });

const description = "Put down a deposit to save your spot. Show up and get it back.";

export const metadata: Metadata = {
  title: { default: "ShowUp", template: "%s | ShowUp" },
  description,
  openGraph: { siteName: "ShowUp", description },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={bricolage.variable}>
      <body className="flex min-h-dvh flex-col">
        <AccountProvider>
          <Header />
          {children}
          <Footer />
        </AccountProvider>
      </body>
    </html>
  );
}
