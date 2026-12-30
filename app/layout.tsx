import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";
import { Suspense } from "react";
import { StaffSignedInScript } from "@/components/landing/StaffSignedInScript";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "QorMenu",
  description: "QR menu and ordering for restaurant tables and hotel rooms.",
};

async function SignedInScript() {
  const nonce = (await headers()).get("x-nonce") || undefined;
  return <StaffSignedInScript nonce={nonce} />;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-white font-sans text-neutral-900">
        <Suspense fallback={null}>
          <SignedInScript />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
