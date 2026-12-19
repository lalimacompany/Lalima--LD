import type { Metadata } from "next";
import { Space_Grotesk, Plus_Jakarta_Sans, Fira_Code } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
  weight: ["500", "600", "700"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const firaCode = Fira_Code({
  subsets: ["latin"],
  variable: "--font-fira-code",
  display: "swap",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Lalima Leads Dashboard",
  description: "Internal read-only course enquiry and attribution dashboard for Lalima.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
  icons: {
    icon: "/assets/lalima-logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${plusJakartaSans.variable} ${firaCode.variable}`}
    >
      <body className="min-h-screen bg-df-bg text-df-dark font-sans antialiased selection:bg-df-yellow selection:text-df-dark relative">
        <div
          className="fixed inset-0 bg-lalima-dots opacity-50 pointer-events-none -z-10"
          aria-hidden="true"
        />
        {children}
      </body>
    </html>
  );
}
