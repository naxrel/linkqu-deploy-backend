"use client";

import { FcGoogle } from "react-icons/fc";
import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import { IoArrowBack } from "react-icons/io5";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

// URL Backend (Sesuai VPS)
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export default function LoginPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  // --- STATE MANAGEMENT ---
  const [formData, setFormData] = useState({
    identifier: "", // Bisa Username atau Email
    password: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // Redirect ke dashboard jika user sudah login (Session NextAuth)
  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      router.push("/dashboard");
    }
  }, [status, session, router]);

  // --- HANDLER LOGIN MANUAL ---
  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      // 1. Hit Backend Go
      const res = await fetch(`${API_BASE_URL}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Login gagal, periksa username/password.");
      }

      // 2. Sukses: Simpan Sesi ke LocalStorage (Agar Dashboard bisa baca)
      localStorage.setItem("user_session", JSON.stringify({
        id: data.user.id,
        name: data.user.name,
        username: data.user.username,
        email: data.user.email,
        // Handle format sql.NullString dari backend
        photoUrl: data.user.photoUrl?.String || data.user.photoUrl || "",
        isLoggedIn: true
      }));

      // 3. Redirect
      router.push("/dashboard");

    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleGoogleLogin = () => {
    signIn("google");
  };

  // Loading state
  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="text-gray-600 animate-pulse">Loading...</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-white px-8 py-6 font-sans">
      
      {/* Back Button */}
      <div className="absolute top-6 left-6">
        <Link href="/" className="text-gray-700 active:opacity-60">
            <IoArrowBack size={24} />
        </Link>
      </div>

      {/* Main Content Container */}
      <div className="flex flex-1 flex-col justify-center max-w-sm mx-auto w-full">
        
        {/* Header Section */}
        <div className="mb-10 text-center">
          <h1 className="mb-3 text-4xl font-bold text-[#2d3748]">linkQu</h1>
          <p className="text-[13px] leading-relaxed text-[#8c8c8c] px-2">
            LinkQu membantu kamu membagikan semua platform hanya dalam satu tautan.
          </p>
        </div>

        {/* Input Form Section */}
        <form onSubmit={handleManualLogin} className="space-y-6 mb-8">
            {/* Username/Email Input */}
            <div className="relative">
                <input 
                    type="text" 
                    placeholder="Username atau Email*" 
                    value={formData.identifier}
                    onChange={(e) => setFormData({...formData, identifier: e.target.value})}
                    className="w-full border-b border-gray-300 py-3 text-gray-700 text-base outline-none focus:border-[#435370] transition-colors placeholder-gray-400"
                    required
                />
            </div>

            {/* Password Input */}
            <div className="relative">
                <input 
                    type="password" 
                    placeholder="Password*" 
                    value={formData.password}
                    onChange={(e) => setFormData({...formData, password: e.target.value})}
                    className="w-full border-b border-gray-300 py-3 text-gray-700 text-base outline-none focus:border-[#435370] transition-colors placeholder-gray-400"
                    required
                />
            </div>

            {/* Error Message */}
            {error && (
                <div className="text-red-500 text-sm text-center bg-red-50 p-2 rounded-lg">
                    {error}
                </div>
            )}

            {/* 1. Tombol Masuk (Submit Form) */}
            <button 
                type="submit"
                disabled={isLoading}
                className="w-full rounded-full bg-[#435370] py-3.5 text-[15px] font-bold text-white shadow-lg shadow-[#435370]/30 transition-transform active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
            >
                {isLoading ? "Memuat..." : "Masuk"}
            </button>
        </form>

        {/* Action Buttons Group */}
        <div className="space-y-4">
          
          {/* Divider */}
          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-gray-200"></div>
            <span className="flex-shrink mx-4 text-gray-400 text-xs">ATAU</span>
            <div className="flex-grow border-t border-gray-200"></div>
          </div>

          {/* 2. Tombol Google */}
          <button 
            type="button" // Penting agar tidak men-submit form
            onClick={handleGoogleLogin}
            className="relative flex w-full items-center justify-center gap-3 rounded-full bg-[#435370] py-3.5 text-[15px] font-bold text-white shadow-lg shadow-[#435370]/30 transition-transform active:scale-[0.98]"
          >
            <div className="bg-white rounded-full p-0.5">
                 <FcGoogle size={18} />
            </div>
            Masuk dengan Google
          </button>

        </div>

        {/* Footer: Lupa Password */}
        <div className="mt-12 text-center">
          <button type="button" className="text-sm text-[#8c8c8c] underline decoration-1 underline-offset-4 hover:text-[#435370] transition-colors">
            Lupa Password?
          </button>
          <p className="mt-4 text-xs text-gray-400">
             Belum punya akun? <Link href="/register" className="text-[#435370] font-bold hover:underline">Daftar disini</Link>
          </p>
        </div>

      </div>
    </div>
  );
}
