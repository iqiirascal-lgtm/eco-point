import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Poppins, Outfit } from "next/font/google";
import FeedbackProvider from "@/components/FeedbackProvider";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-bricolage",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-poppins",
});

const geom = Outfit({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--font-geom",
});

export const metadata: Metadata = {
  title: "ECO POINT - UPJ Campus Waste Management",
  description: "Platform bank sampah kampus dengan sistem poin dan merchandise",
  applicationName: "ECO POINT",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ECO POINT",
  },
  icons: {
    icon: "/icon.png",
    apple: "/pwa-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#40916c",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${poppins.variable} ${bricolage.variable} ${geom.variable}`}
    >
      <body className="min-h-screen bg-offwhite [font-family:var(--font-poppins)]">
        <FeedbackProvider>{children}</FeedbackProvider>
      </body>
    </html>
  );
}
