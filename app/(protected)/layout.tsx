"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { status } = useSession();
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    // 1. Jika NextAuth sedang loading, tunggu sebentar
    if (status === "loading") return;

    // 2. Cek LocalStorage (Untuk user yang login manual via Email/Password backend Go)
    const localSess = typeof window !== "undefined" ? localStorage.getItem("user_session") : null;

    // 3. LOGIC SATPAM:
    // Jika NextAuth bilang "Unauthenticated" DAN LocalStorage juga kosong...
    if (status === "unauthenticated" && !localSess) {
       // TENDANG KE LOGIN!
       router.replace("/login");
    } else {
       // Silakan masuk bos
       setIsAuthorized(true);
    }
  }, [status, router]);

  // Tampilkan layar loading putih bersih selama satpam memeriksa
  // Ini mencegah user melihat dashboard sekilas sebelum ditendang (flicker)
  if (!isAuthorized) {
     return (
       <div className="flex h-screen w-full items-center justify-center bg-white">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#435370] border-t-transparent"></div>
       </div>
     );
  }

  // Jika lolos, tampilkan halaman aslinya
  return <>{children}</>;
}