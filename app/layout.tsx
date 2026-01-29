import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers"; // <--- 1. Import ini

export const metadata: Metadata = {
  title: "Linkqu",
  description: "Bagikan tautan dengan mudah dan cepat",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen justify-center bg-gray-100 font-sans text-gray-900 antialiased">
        
        {/* 2. Bungkus konten di dalam Providers */}
        <Providers>
            
            {/* Wrapper Mobile-First (max-w-md) */}
            <main className="w-full max-w-md bg-white shadow-2xl min-h-screen relative">
              {children}
            </main>

        </Providers>
        
      </body>
    </html>
  );
}