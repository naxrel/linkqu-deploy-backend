"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useRef, Suspense } from "react";
import { IoArrowBack } from "react-icons/io5";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // --- STATE MANAGEMENT ---
  const [step, setStep] = useState<"loading" | "register" | "otp" | "google_form">("loading");
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({ name: "", username: "" });

  const [formData, setFormData] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
    address: "",
    googleId: "", 
    photoUrl: "",
  });

  const [otp, setOtp] = useState<string[]>(new Array(6).fill(""));
  const [timer, setTimer] = useState(300);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // --- 1. CEK URL PARAMS (dari Google OAuth redirect) ---
  useEffect(() => {
    const googleId = searchParams.get("google_id");
    const email = searchParams.get("email");
    const name = searchParams.get("name");
    const photo = searchParams.get("photo");
    
    if (googleId && email) {
      // User dari Google OAuth -> Tampilkan form pelengkap
      console.log("📝 User baru dari Google OAuth");
      setFormData({
        name: decodeURIComponent(name || ""),
        username: "",
        email: decodeURIComponent(email),
        password: "", // Tidak perlu password untuk Google
        address: "",
        googleId: googleId,
        photoUrl: decodeURIComponent(photo || ""),
      });
      setStep("google_form");
    } else {
      // Register manual biasa
      setStep("register");
    }
  }, [searchParams]);

  const saveSessionAndRedirect = (userData: any) => {
    localStorage.setItem("user_session", JSON.stringify({
      ...userData,
      photoUrl: userData.photoUrl?.String || userData.photoUrl,
      isLoggedIn: true
    }));
    router.replace("/dashboard");
  };

  // --- VALIDATION HELPER ---
  const validateName = (value: string) => !value.trim() ? "Nama wajib diisi" : "";
  const validateUsername = (value: string) => {
    if (!value.trim()) return "Username wajib diisi";
    if (/\s/.test(value)) return "Tidak boleh ada spasi";
    if (!/^[a-zA-Z0-9]+$/.test(value)) return "Hanya huruf dan angka";
    return "";
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData({ ...formData, [field]: value });
    if (field === "name") setFieldErrors(p => ({ ...p, name: "" }));
    if (field === "username") setFieldErrors(p => ({ ...p, username: "" }));
  };

  const handleBlur = (field: string, value: string) => {
     if (field === "name") setFieldErrors(p => ({ ...p, name: validateName(value) }));
     if (field === "username") setFieldErrors(p => ({ ...p, username: validateUsername(value) }));
  };

  // --- 2. SUBMIT REGISTER (MANUAL & GOOGLE) ---
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Validasi Akhir
    const nameErr = validateName(formData.name);
    const userErr = validateUsername(formData.username);
    if (nameErr || userErr) {
        setFieldErrors({ name: nameErr, username: userErr });
        return;
    }
    
    setIsLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Gagal mendaftar");

      if (data.needOtp) {
        // Register Manual -> OTP
        setStep("otp");
        setTimer(300);
      } else {
        // Register Google -> Login Sukses
        saveSessionAndRedirect(data.user);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // --- 3. OTP LOGIC ---
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (step === "otp" && timer > 0) {
      interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [step, timer]);

  const handleOtpChange = (element: HTMLInputElement, index: number) => {
    if (isNaN(Number(element.value))) return;
    const newOtp = [...otp];
    newOtp[index] = element.value;
    setOtp(newOtp);
    if (element.value && index < 5) otpInputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) otpInputRefs.current[index - 1]?.focus();
  };

  const handleVerifyOtp = async () => {
    const otpCode = otp.join("");
    if (otpCode.length < 6) return setError("Lengkapi 6 digit kode OTP.");

    setIsLoading(true);
    setError("");

    try {
      const res = await fetch(`${API_BASE_URL}/api/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email, otp: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Kode OTP Salah.");

      saveSessionAndRedirect(data.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (timer > 0) return;
    setIsLoading(true);
    try {
        const res = await fetch(`${API_BASE_URL}/api/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(formData),
        });
        if (!res.ok) throw new Error("Gagal kirim ulang.");
        setTimer(300);
        setOtp(new Array(6).fill(""));
        alert("OTP baru dikirim!");
    } catch (err: any) { setError(err.message); } 
    finally { setIsLoading(false); }
  };

  // ===================== UI RENDERING =====================

  // 0. LOADING SCREEN (Saat cek session)
  if (step === "loading") {
    return (
        <div className="flex min-h-screen items-center justify-center bg-white">
            <div className="text-gray-400 text-sm animate-pulse">Memuat...</div>
        </div>
    );
  }

  // 1. GOOGLE FORM (User Baru via Google)
  if (step === "google_form") {
    return (
      <div className="flex min-h-screen flex-col bg-white px-6 py-6">
      <div className="mb-8 mt-10 text-center">
      <h1 className="text-2xl font-bold text-[#435370]">Satu Langkah Lagi!</h1>
      <p className="text-gray-500 text-sm mt-2">Lengkapi profil untuk akun Google Anda.</p>
      </div>

      <div className="mb-6 flex justify-center">
      <img
      src={formData.photoUrl || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"}
      className="h-20 w-20 rounded-full object-cover border-2 border-gray-100 shadow-sm"
      alt="Profile"
      />
      </div>

      <form className="flex flex-col space-y-5" onSubmit={handleRegisterSubmit}>

      {/* --- BAGIAN INI DIHAPUS AGAR EMAIL TIDAK MUNCUL --- */}
      {/* <div className="group opacity-70">
        <label className="mb-1 block text-xs font-bold text-gray-400 uppercase">Email (Terhubung)</label>
        <input type="text" value={formData.email} disabled className="w-full border-b border-gray-200 py-2 text-gray-600 bg-transparent cursor-not-allowed font-medium" />
        </div>
        */}
        {/* --------------------------------------------------- */}

        {/* Nama (Bisa diedit user) */}
        <div className="group">
        <label className="mb-1 block text-sm font-medium text-gray-500">Nama Lengkap*</label>
        <input
        type="text"
        value={formData.name}
        onChange={(e) => handleInputChange("name", e.target.value)}
        onBlur={(e) => handleBlur("name", e.target.value)}
        className={`w-full border-b py-2 outline-none bg-transparent ${fieldErrors.name ? "border-red-500" : "border-gray-300 focus:border-[#435370]"}`}
        />
        </div>

        {/* Username */}
        <div className="group">
        <label className="mb-1 block text-sm font-medium text-gray-500">Username*</label>
        <input
        type="text"
        value={formData.username}
        onChange={(e) => handleInputChange("username", e.target.value.replace(/[^a-zA-Z0-9]/g, ""))}
        onBlur={(e) => handleBlur("username", e.target.value)}
        className={`w-full border-b py-2 outline-none bg-transparent ${fieldErrors.username ? "border-red-500" : "border-gray-300 focus:border-[#435370]"}`}
        />
        {fieldErrors.username && <p className="text-xs text-red-500 mt-1">{fieldErrors.username}</p>}
        </div>

        {/* Alamat */}
        <div className="group">
        <label className="mb-1 block text-sm font-medium text-gray-500">Alamat (Opsional)</label>
        <textarea
        rows={2}
        value={formData.address}
        onChange={(e) => setFormData({...formData, address: e.target.value})}
        className="w-full border-b border-gray-300 py-2 outline-none focus:border-[#435370] bg-transparent resize-none"
        />
        </div>

        {error && <p className="text-red-500 text-sm text-center bg-red-50 p-2 rounded">{error}</p>}

        <button
        type="submit"
        disabled={isLoading}
        className="w-full mt-6 rounded-full bg-[#435370] py-3.5 font-bold text-white shadow-lg active:scale-95 disabled:opacity-70 transition-transform"
        >
        {isLoading ? "Menyimpan..." : "Selesai & Masuk"}
        </button>
        </form>
        </div>
    );
  }

  // 2. REGISTER MANUAL FORM
  if (step === "register") {
    return (
      <div className="flex min-h-screen flex-col bg-white px-6 py-6">
        <div className="relative mb-10 flex items-center justify-center">
          <Link href="/" className="absolute left-0 text-gray-700 p-2 -ml-2"><IoArrowBack size={24} /></Link>
          <h1 className="text-xl font-bold text-gray-900">Daftar Akun</h1>
        </div>

        <form className="flex flex-col space-y-6" onSubmit={handleRegisterSubmit}>
          {/* Form Manual Inputs */}
          <div className="group">
            <label className="mb-1 block text-sm font-medium text-gray-500">Nama Lengkap*</label>
            <input 
              type="text"
              value={formData.name}
              onChange={(e) => handleInputChange("name", e.target.value)}
              onBlur={(e) => handleBlur("name", e.target.value)}
              className={`w-full border-b py-2 outline-none bg-transparent ${fieldErrors.name ? "border-red-500" : "border-gray-300 focus:border-[#435370]"}`}
            />
             {fieldErrors.name && <p className="text-xs text-red-500 mt-1">{fieldErrors.name}</p>}
          </div>

          <div className="group">
            <label className="mb-1 block text-sm font-medium text-gray-500">Username*</label>
            <input 
              type="text"
              value={formData.username}
              onChange={(e) => handleInputChange("username", e.target.value.replace(/[^a-zA-Z0-9]/g, ""))}
              onBlur={(e) => handleBlur("username", e.target.value)}
              className={`w-full border-b py-2 outline-none bg-transparent ${fieldErrors.username ? "border-red-500" : "border-gray-300 focus:border-[#435370]"}`}
            />
            {fieldErrors.username && <p className="text-xs text-red-500 mt-1">{fieldErrors.username}</p>}
          </div>

          <div className="group">
            <label className="mb-1 block text-sm font-medium text-gray-500">Email*</label>
            <input 
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({...formData, email: e.target.value})}
              className="w-full border-b border-gray-300 py-2 outline-none focus:border-[#435370] bg-transparent"
              required
            />
          </div>

          <div className="group">
            <label className="mb-1 block text-sm font-medium text-gray-500">Password*</label>
            <input 
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({...formData, password: e.target.value})}
              className="w-full border-b border-gray-300 py-2 outline-none focus:border-[#435370] bg-transparent"
              required
              minLength={6}
            />
          </div>

          <div className="group">
            <label className="mb-1 block text-sm font-medium text-gray-500">Alamat (Opsional)</label>
            <textarea 
               value={formData.address}
               onChange={(e) => setFormData({...formData, address: e.target.value})}
               className="w-full border-b border-gray-300 py-2 outline-none focus:border-[#435370] bg-transparent resize-none"
               rows={1}
            />
          </div>

          {error && <p className="text-red-500 text-sm text-center bg-red-50 p-2 rounded">{error}</p>}

          <div className="pt-8">
            <button 
              type="submit"
              disabled={isLoading}
              className="w-full rounded-full bg-[#435370] py-3.5 text-base font-bold text-white shadow-xl shadow-[#435370]/30 transition-transform active:scale-95 disabled:opacity-70"
            >
              {isLoading ? "Memproses..." : "Daftar"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // 3. OTP VERIFICATION
  if (step === "otp") {
    return (
        <div className="flex min-h-screen flex-col bg-white px-6 py-6">
        <div className="relative mb-10 flex items-center justify-center">
            <button onClick={() => setStep("register")} className="absolute left-0 text-gray-700 p-2 -ml-2">
                <IoArrowBack size={24} />
            </button>
            <h1 className="text-xl font-bold text-gray-900">Verifikasi OTP</h1>
        </div>

        <div className="mt-8 flex flex-col items-center">
            <p className="text-center text-gray-500 mb-8">
                Kode dikirim ke <br/><span className="font-bold text-gray-800">{formData.email}</span>
            </p>

            <div className={`mb-8 text-2xl font-mono font-medium ${timer < 60 ? 'text-red-500' : 'text-gray-900'}`}>
                {Math.floor(timer / 60).toString().padStart(2, "0")}:{ (timer % 60).toString().padStart(2, "0") }
            </div>

            <div className="flex gap-2 mb-10 w-full justify-center">
                {otp.map((data, index) => (
                    <input
                        key={index}
                        type="tel" // Use tel for number pad on mobile
                        maxLength={1}
                        value={data}
                        ref={(el) => { otpInputRefs.current[index] = el }}
                        onChange={(e) => handleOtpChange(e.target, index)}
                        onKeyDown={(e) => handleKeyDown(e, index)}
                        className="w-11 h-14 border-b-2 border-gray-300 text-center text-2xl font-bold text-gray-800 outline-none focus:border-[#435370] transition-colors bg-transparent"
                    />
                ))}
            </div>

            {error && <div className="mb-6 text-sm text-red-600 bg-red-50 px-4 py-2 rounded-md w-full text-center">{error}</div>}

            <button 
                onClick={handleVerifyOtp} 
                disabled={isLoading} 
                className="w-full rounded-full bg-[#435370] py-3.5 text-base font-bold text-white shadow-xl active:scale-95 disabled:opacity-70"
            >
                {isLoading ? "Memverifikasi..." : "Verifikasi"}
            </button>
            
            <div className="mt-8 text-center">
                <button 
                    onClick={handleResendOtp} 
                    disabled={timer > 0 || isLoading}
                    className={`text-sm font-bold ${timer > 0 ? 'text-gray-300' : 'text-[#435370] hover:underline'}`}
                >
                    Kirim Ulang Kode
                </button>
            </div>
        </div>
        </div>
    );
  }

  return null;
}

export default function RegisterPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="text-gray-400 text-sm animate-pulse">Memuat...</div>
      </div>
    }>
      <RegisterContent />
    </Suspense>
  );
}
