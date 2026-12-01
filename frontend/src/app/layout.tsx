import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CareSync | Connected Telemedicine, AI Triage & Emergency Care (India)",
  description:
    "Clean Clinical Healthcare platform connecting patients, doctors, and ambulance drivers across Bengaluru & India with ABHA, Ayushman Bharat PM-JAY, AI triage, pharmacy, and blood bank.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-[#F8FAFC] text-[#0F172A] min-h-screen">
        {children}
      </body>
    </html>
  );
}
