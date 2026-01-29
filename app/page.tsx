"use client";

import Link from "next/link";
import { FcGoogle } from "react-icons/fc";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function OnboardingPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  // --- LOGIC AREA (TIDAK DISENTUH) ---
  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      router.push("/dashboard");
    }
  }, [status, session, router]);

  const handleGoogleLogin = () => {
    signIn("google", { callbackUrl: "/dashboard" });
  };

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#3b82f6] border-t-transparent"></div>
      </div>
    );
  }
  // ------------------------------------

  return (
    // UBAHAN 1: Hapus 'flex-col' dan 'items-center' dari container utama.
    // Kita gunakan 'justify-center' untuk vertikal, tapi biarkan horizontal flow natural.
    <div className="flex min-h-screen items-center justify-center bg-white">

    {/* Definisi Animasi */}
    <style jsx global>{`
      @keyframes fadeInUp {
        from { opacity: 0; transform: translateY(15px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .animate-fade-up {
        animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        opacity: 0;
      }
      .delay-100 { animation-delay: 0.1s; }
      .delay-200 { animation-delay: 0.2s; }
      .delay-300 { animation-delay: 0.3s; }
      `}</style>

      {/* CONTAINER WIDTH
        Agar layout tidak melebar ke seluruh layar PC, kita batasi max-width (max-w-[380px]).
  'mx-auto' menjaga dia tetap di tengah layar secara horizontal.
  'px-6' memberi jarak aman di HP.
  */}
  <div className="w-full max-w-[380px] px-6">

  {/* 1. Header Section (Logo & Text) - RATA KIRI */}
  <div className="mb-10 animate-fade-up">
  {/* Logo & Brand Name Side-by-Side */}
  <div className="flex items-center gap-3 mb-5">
  {/* Logo Circle */}
  <div className="h-[52px] w-[52px] shrink-0 rounded-full bg-[#3b82f6] shadow-lg shadow-blue-200"></div>
  {/* Teks Linkqu */}
  <h1 className="text-[42px] font-bold text-[#3b82f6] tracking-tight leading-none">
  Linkqu
  </h1>
  </div>

  {/* Deskripsi - RATA KIRI (Default) */}
  {/* Menghapus 'text-center' agar sesuai request layout gambar */}
  <p className="text-[17px] leading-relaxed text-gray-600 font-medium pr-4">
  Masuk atau daftar untuk menikmati berbagi tautan dengan mudah!
  </p>
  </div>

  {/* 2. Button Group - Tetap Full Width mengikuti container */}
  <div className="space-y-5 animate-fade-up delay-100">

  {/* Tombol Google (Hitam - Paling Atas) */}
  <button
  onClick={handleGoogleLogin}
  className="group relative flex w-full items-center justify-center gap-3 rounded-full bg-black py-4 text-[15px] font-bold text-white shadow-xl shadow-gray-200 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl active:scale-95"
  >
  <FcGoogle size={22} />
  <span>Lanjutkan dengan Google</span>
  </button>

  {/* Divider "atau" */}
  <div className="flex items-center gap-4 animate-fade-up delay-200">
  <div className="h-px flex-1 bg-gray-200"></div>
  <span className="text-sm font-medium text-gray-400 pb-0.5">atau</span>
  <div className="h-px flex-1 bg-gray-200"></div>
  </div>

  <div className="space-y-3.5 animate-fade-up delay-300">
  {/* Tombol Buat Akun (Slate/Dark Blue) */}
  <Link href="/register" className="block w-full">
  <button className="w-full rounded-full bg-[#4e6383] py-4 text-[15px] font-bold text-white shadow-lg shadow-[#4e6383]/20 transition-all duration-300 hover:-translate-y-1 hover:bg-[#3d4f6a] active:scale-95">
  Buat Akun
  </button>
  </Link>

  {/* Tombol Masuk (Biru Terang) */}
  <Link href="/login" className="block w-full">
  <button className="w-full rounded-full bg-[#3b82f6] py-4 text-[15px] font-bold text-white shadow-lg shadow-blue-400/20 transition-all duration-300 hover:-translate-y-1 hover:bg-[#2563eb] active:scale-95">
  Masuk
  </button>
  </Link>
  </div>
  </div>

  </div>
  </div>
  );
}
