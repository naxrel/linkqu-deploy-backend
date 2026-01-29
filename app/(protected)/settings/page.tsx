"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { 
  IoPersonOutline, 
  IoLockClosedOutline, 
  IoShareSocialOutline, 
  IoHelpCircleOutline, 
  IoInformationCircleOutline, 
  IoLogOutOutline, 
  IoChevronForward
} from "react-icons/io5";
import BottomNavigation from "../../components/BottomNavigation";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

type MenuItemProps = {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick?: () => void;
  isRed?: boolean; 
};

const MenuItem = ({ icon, title, subtitle, onClick, isRed = false }: MenuItemProps) => (
  <div 
    onClick={onClick}
    className="flex items-center justify-between py-4 cursor-pointer active:opacity-70 transition-opacity group"
  >
    <div className="flex items-center gap-4">
      <div className={`text-2xl ${isRed ? "text-red-500" : "text-[#435370]"}`}>
        {icon}
      </div>
      <div className="flex flex-col">
        <span className={`font-bold text-[15px] ${isRed ? "text-red-500" : "text-gray-900"}`}>
            {title}
        </span>
        <span className="text-gray-400 text-xs font-medium">{subtitle}</span>
      </div>
    </div>
    <IoChevronForward className={`text-xl ${isRed ? "text-red-300" : "text-gray-400"}`} />
  </div>
);

export default function SettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  // Cek apakah ada backup session di LocalStorage
  // (safe check) karena ini environment browser
  const hasLocalStorageSession = typeof window !== 'undefined' 
    ? localStorage.getItem("user_session") 
    : null;

  const [profile, setProfile] = useState({
    name: "",
    username: "",
    image: "",
    isLoaded: false
  });

  // --- 1. LOGIC REDIRECT YANG DIPERBAIKI ---
  useEffect(() => {
    // Cek ulang local storage di dalam useEffect untuk memastikan data terbaru
    const currentStorage = localStorage.getItem("user_session");

    // HANYA redirect ke login jika:
    // 1. NextAuth bilang unauthenticated
    // 2. DAN Tidak ada data di LocalStorage (artinya benar-benar tidak login)
    if (status === "unauthenticated" && !currentStorage) {
      router.replace("/login");
    }
  }, [status, router]);

  // --- 2. FETCH DATA ---
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const storedSession = localStorage.getItem("user_session");
        let emailToFetch = "";

        if (storedSession) {
          const parsed = JSON.parse(storedSession);
          emailToFetch = parsed.email;
          
          // Set initial data dari storage biar cepat
          setProfile({
            name: parsed.name,
            username: parsed.username,
            image: parsed.photoUrl,
            isLoaded: true
          });
        } else if (session?.user?.email) {
          emailToFetch = session.user.email;
        }

        if (emailToFetch) {
          const res = await fetch(`${API_BASE_URL}/api/check-email`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: emailToFetch }),
          });

          const data = await res.json();
          
          if (data.exists && data.user) {
            setProfile({
              name: data.user.name,
              username: data.user.username,
              image: data.user.photoUrl?.String || data.user.photoUrl || "",
              isLoaded: true
            });
            
            // Update storage agar tetap sinkron
            localStorage.setItem("user_session", JSON.stringify({
               ...data.user,
               photoUrl: data.user.photoUrl?.String || data.user.photoUrl,
               isLoggedIn: true
            }));
          }
        }
      } catch (err) {
        console.error("Gagal fetch settings:", err);
      }
    };

    fetchUserData();
  }, [session, status]);

  const handleLogout = async () => {
    try {
      // Hapus storage terlebih dahulu
      localStorage.removeItem("user_session");
      
      // SignOut dengan redirect ke login
      await signOut({ callbackUrl: "/login", redirect: true });
    } catch (error) {
      console.error("Error saat logout:", error);
      // Fallback: paksa redirect manual jika signOut gagal
      router.push("/login");
    }
  };

  const displayName = profile.isLoaded ? profile.name : (session?.user?.name || "Guest");
  const displayUsername = profile.isLoaded ? profile.username : "guest";
  const displayImage = profile.image || session?.user?.image || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png";

  // 3. Tampilkan loading screen jika unauthenticated dan tidak ada session
  if (status === "unauthenticated" && !hasLocalStorageSession) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-[#f2f3f5]">
            <div className="text-gray-400 text-sm animate-pulse">Memuat...</div>
        </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-[#f2f3f5] pb-24 font-sans">
      
      {/* --- Header Title --- */}
      <div className="pt-8 pb-6 text-center">
        <h1 className="text-2xl font-bold text-gray-800 tracking-tight">Pengaturan</h1>
      </div>

      <div className="px-5 flex flex-col gap-5">
        
        {/* --- Profile Card --- */}
        <div className="bg-white rounded-[2rem] p-4 flex items-center gap-4 shadow-sm border border-gray-100">
          <div className="h-16 w-16 rounded-full overflow-hidden bg-gray-100 border border-gray-100 shrink-0">
            <img 
              src={displayImage}
              alt="Profile" 
              className="h-full w-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src = "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png";
              }}
            />
          </div>
          
          <div className="flex flex-col overflow-hidden">
            <h2 className="text-lg font-bold text-gray-900 truncate">{displayName}</h2>
            <p className="text-gray-400 text-sm truncate">linkqu.oedtang.app/{displayUsername}</p>
          </div>
        </div>

        {/* --- Main Menu Section --- */}
        <div className="bg-white rounded-[2rem] px-6 py-2 shadow-sm border border-gray-100 flex flex-col divide-y divide-gray-50">
          
          <MenuItem 
            icon={<IoPersonOutline />} 
            title="Edit Profil" 
            subtitle="Ubah foto, nama, dan info dasar" 
            onClick={() => router.push("/settings/editprofile")}
          />
          
          <MenuItem 
            icon={<IoLockClosedOutline />} 
            title="Keamanan" 
            subtitle="Ganti password & proteksi akun" 
            onClick={() => router.push("/settings/changepassword")}
          />

          <MenuItem 
            icon={<IoShareSocialOutline />} 
            title="Integrasi Sosial" 
            subtitle="Hubungkan Instagram, TikTok, dll" 
            onClick={() => alert("Fitur Integrasi akan segera hadir!")} 
          />

          <MenuItem 
            icon={<IoHelpCircleOutline />} 
            title="Bantuan & Dukungan" 
            subtitle="Pusat bantuan dan layanan pelanggan" 
            onClick={() => alert("Hubungi support melalui:  noreply.linkqu@gmail.com")}
          />
        </div>

        {/* --- Info & Logout Section --- */}
        <div className="bg-white rounded-[2rem] px-6 py-2 shadow-sm border border-gray-100 flex flex-col divide-y divide-gray-50">
          
          <MenuItem 
            icon={<IoInformationCircleOutline />} 
            title="Tentang Linkqu" 
            subtitle="Versi 1.0.1 (Beta)"
            onClick={() => alert("Linkqu versi 1.0.1 - Masih dalam perkembangan")}
          />

          <MenuItem 
            icon={<IoLogOutOutline className="transform rotate-180" />} 
            title="Keluar" 
            subtitle="Akhiri sesi login Anda saat ini" 
            onClick={handleLogout}
            isRed={true}
          />

        </div>

      </div>

      <BottomNavigation />

    </div>
  );
}
