"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { IoArrowBack, IoEye, IoEyeOff } from "react-icons/io5";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

// --- Reusable Password Component (Updated: Controlled Component) ---
type PasswordInputProps = {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isVisibleDefault?: boolean;
};

const PasswordInput = ({ label, value, placeholder, onChange, isVisibleDefault = false }: PasswordInputProps) => {
  const [isVisible, setIsVisible] = useState(isVisibleDefault);

  return (
    <div className="flex flex-col gap-2">
      <label className="text-[#435370] font-medium text-[15px]">{label}</label>
      <div className="relative">
        <input
          type={isVisible ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="w-full bg-white rounded-xl px-4 py-3 text-gray-800 font-semibold outline-none focus:ring-2 focus:ring-[#435370]/20 transition-all shadow-sm pr-12 placeholder-gray-300"
        />
        <button
          type="button"
          onClick={() => setIsVisible(!isVisible)}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#435370] transition-colors"
        >
          {isVisible ? <IoEyeOff size={22} /> : <IoEye size={22} />}
        </button>
      </div>
    </div>
  );
};

export default function ChangePasswordPage() {
  const router = useRouter();

  // State Form
  const [formData, setFormData] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });

  // Ambil Email dari LocalStorage
  useEffect(() => {
    const storedSession = localStorage.getItem("user_session");
    if (storedSession) {
      const parsed = JSON.parse(storedSession);
      setEmail(parsed.email);
    }
  }, []);

  // Handle Input Change
  const handleChange = (field: string, val: string) => {
    setFormData({ ...formData, [field]: val });
    setMessage({ text: "", type: "" }); // Reset error pas ngetik
  };

  // Handle Submit
  const handleSubmit = async () => {
    // 1. Validasi Dasar
    if (!formData.oldPassword || !formData.newPassword || !formData.confirmPassword) {
        setMessage({ text: "Semua kolom wajib diisi", type: "error" });
        return;
    }
    if (formData.newPassword !== formData.confirmPassword) {
        setMessage({ text: "Konfirmasi password tidak cocok", type: "error" });
        return;
    }
    if (formData.newPassword.length < 6) {
        setMessage({ text: "Password baru minimal 6 karakter", type: "error" });
        return;
    }

    setLoading(true);

    try {
        const res = await fetch(`${API_BASE_URL}/api/change-password`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: email,
                oldPassword: formData.oldPassword,
                newPassword: formData.newPassword
            }),
        });

        const data = await res.json();

        if (!res.ok) {
            throw new Error(data.message || "Gagal mengubah password");
        }

        setMessage({ text: "Password berhasil diubah!", type: "success" });
        
        // Reset Form
        setFormData({ oldPassword: "", newPassword: "", confirmPassword: "" });

        // Redirect setelah sukses (opsional)
        setTimeout(() => router.back(), 1500);

    } catch (err: any) {
        setMessage({ text: err.message, type: "error" });
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f2f3f5] font-sans flex flex-col pb-10">
      
      {/* --- Header Section --- */}
      <div className="relative px-6 pt-8 pb-4">
        <button 
          onClick={() => router.back()} 
          className="flex items-center gap-1 text-[#435370] font-bold text-sm active:opacity-60 transition-opacity w-fit"
        >
          <IoArrowBack size={18} />
          <span>Kembali</span>
        </button>
      </div>

      <div className="flex-1 px-6 flex flex-col">
        {/* Title */}
        <div className="mb-8 mt-4 text-center">
             <h1 className="text-2xl font-bold text-black tracking-tight">Ganti Password</h1>
             <p className="text-xs text-gray-400 mt-2">Pastikan password baru Anda aman.</p>
        </div>

        {/* Notifikasi */}
        {message.text && (
            <div className={`mb-6 p-3 rounded-xl text-center text-sm font-semibold ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                {message.text}
            </div>
        )}

        {/* --- Form Fields --- */}
        <div className="flex flex-col gap-5">
          <PasswordInput 
            label="Password Lama" 
            value={formData.oldPassword}
            onChange={(e) => handleChange("oldPassword", e.target.value)}
            placeholder="Masukkan password saat ini"
          />
          
          <PasswordInput 
            label="Password Baru" 
            value={formData.newPassword}
            onChange={(e) => handleChange("newPassword", e.target.value)}
            placeholder="Minimal 6 karakter"
          />
          
          <PasswordInput 
            label="Konfirmasi Password Baru" 
            value={formData.confirmPassword}
            onChange={(e) => handleChange("confirmPassword", e.target.value)}
            placeholder="Ulangi password baru"
          />
        </div>

        {/* --- Submit Button --- */}
        <div className="mt-12">
          <button 
            onClick={handleSubmit}
            disabled={loading}
            className="w-full bg-[#435370] text-white text-[16px] font-bold py-3.5 rounded-2xl shadow-xl shadow-[#435370]/30 active:scale-[0.98] transition-all disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {loading ? "Memproses..." : "Ubah Password"}
          </button>
        </div>

      </div>
    </div>
  );
}