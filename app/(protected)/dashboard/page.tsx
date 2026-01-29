"use client";

import { useSession, signOut } from "next-auth/react";
import { useState, useEffect } from "react";
import { 
  IoPersonCircle, 
  IoCopyOutline, 
  IoShareSocialOutline, 
  IoCalendarOutline,
  IoLogOutOutline,
  IoEyeOutline,
  IoFingerPrintOutline,
  IoLogoWhatsapp,
  IoClose
} from "react-icons/io5";
import { BsTwitterX } from "react-icons/bs";
import BottomNavigation from "../../components/BottomNavigation";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export default function DashboardPage() {
  const { data: session } = useSession();
  
  // --- STATE ---
  const [userProfile, setUserProfile] = useState({
    name: "Loading...",
    username: "loading...",
    photoUrl: "",
    isLoaded: false
  });

  const [stats, setStats] = useState({
    views: 0,
    clicks: 0
  });

  const [showShareModal, setShowShareModal] = useState(false);

  // State untuk URL Tampilan (Anti Hydration Mismatch)
  // Default kita set ke domain asli biar rapi saat server rendering
  const [publicUrl, setPublicUrl] = useState("linkqu.oedtang.app"); 

  // --- EFFECT: DETEKSI DOMAIN ASLI (CLIENT ONLY) ---
  useEffect(() => {
   
    if (typeof window !== 'undefined') {
        setPublicUrl(window.location.host); // Akan mengambil 'linkqu.oedtang.app' atau 'localhost:3000'
    }
  }, []);

  // --- EFFECT: FETCH DATA ---
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const storedSession = localStorage.getItem("user_session");
        let emailToFetch = "";

        if (storedSession) {
          const parsed = JSON.parse(storedSession);
          emailToFetch = parsed.email;
          setUserProfile({
            name: parsed.name,
            username: parsed.username,
            photoUrl: parsed.photoUrl,
            isLoaded: true
          });
        } else if (session?.user?.email) {
          emailToFetch = session.user.email;
        }

        if (emailToFetch) {
          // --- A. FETCH USER PROFILE & STATS SEJARAH ---
          const resUser = await fetch(`${API_BASE_URL}/api/check-email`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: emailToFetch }),
          });
          const dataUser = await resUser.json();

          if (dataUser.exists && dataUser.user) {
            setUserProfile({
              name: dataUser.user.name,
              username: dataUser.user.username,
              photoUrl: dataUser.user.photoUrl?.String || dataUser.user.photoUrl || "",
              isLoaded: true
            });

            localStorage.setItem("user_session", JSON.stringify({
               ...dataUser.user,
               photoUrl: dataUser.user.photoUrl?.String || dataUser.user.photoUrl,
               isLoggedIn: true
            }));

            setStats({ 
                views: dataUser.user.profileViews || 0,
                clicks: dataUser.user.totalHistoricalClicks || 0 
            });
          }
        }
      } catch (err) {
        console.error("Gagal fetch data dashboard:", err);
      }
    };

    fetchUserData();
  }, [session]);

  const displayName = userProfile.isLoaded ? userProfile.name : (session?.user?.name || "Guest");
  const displayUsername = userProfile.isLoaded ? userProfile.username : "guest";
  const displayImage = userProfile.photoUrl || session?.user?.image;

  // --- SHARE FUNCTIONS ---
  const handleShareWhatsApp = () => {
    const profileUrl = `${publicUrl}/${displayUsername}`;
    const message = `Kunjungi profil saya\n${profileUrl}`;
    const encodedMessage = encodeURIComponent(message);
    window.open(`https://wa.me/?text=${encodedMessage}`, '_blank');
    setShowShareModal(false);
  };

  const handleShareFacebook = () => {
    const profileUrl = `https://${publicUrl}/${displayUsername}`;
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(profileUrl)}`, '_blank');
    setShowShareModal(false);
  };

  const handleShareTwitter = () => {
    const profileUrl = `https://${publicUrl}/${displayUsername}`;
    const text = `Jangan lupa mampir di halaman saya ${profileUrl}`;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
    setShowShareModal(false);
  };

  return (
    <div className="relative flex min-h-screen flex-col pb-24 font-sans bg-[#f2f3f5]">
      
      {/* Background Gradient Header */}
      <div className="absolute top-0 left-0 right-0 h-64 bg-gradient-to-br from-[#435370] to-[#2c3e50] rounded-b-[40px] shadow-lg z-0"></div>

      {/* --- Content Wrapper --- */}
      <div className="relative z-10 px-6 pt-12">
        
        {/* Header User */}
        <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
                {displayImage ? (
                    <img src={displayImage} alt="Profile" className="h-14 w-14 rounded-full border-2 border-white/20 object-cover shadow-md" />
                ) : (
                    <div className="h-14 w-14 rounded-full bg-white/10 flex items-center justify-center border-2 border-white/20 backdrop-blur-sm">
                        <IoPersonCircle className="text-white h-10 w-10" />
                    </div>
                )}
                
                <div className="flex flex-col">
                    <span className="text-blue-100 text-sm font-medium">Selamat Datang kembali,</span>
                    <span className="text-white text-xl font-bold tracking-tight">{displayName}</span>
                </div>
            </div>
        </div>

        {/* --- Stats Cards Section --- */}
        <div className="grid grid-cols-2 gap-4 mb-8">
            <div className="bg-white rounded-3xl p-5 shadow-lg border border-gray-100 flex flex-col items-center justify-center gap-2 group hover:scale-[1.02] transition-transform">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-1">
                    <IoFingerPrintOutline size={24} />
                </div>
                <div className="text-center">
                    <h3 className="text-4xl font-extrabold text-gray-800 tracking-tight">{stats.clicks}</h3>
                    <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mt-1">Total Klik</p>
                </div>
            </div>

            <div className="bg-white rounded-3xl p-5 shadow-lg border border-gray-100 flex flex-col items-center justify-center gap-2 group hover:scale-[1.02] transition-transform">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-1">
                    <IoEyeOutline size={24} />
                </div>
                <div className="text-center">
                    <h3 className="text-4xl font-extrabold text-gray-800 tracking-tight">{stats.views}</h3>
                    <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mt-1">Total Lihat</p>
                </div>
            </div>
        </div>

        {/* --- Action Buttons Row --- */}
        <div className="flex gap-3 mb-6">
            <button 
                onClick={() => {
                    const domain = window.location.origin; 
                    navigator.clipboard.writeText(`${domain}/${displayUsername}`);
                    alert("Link berhasil disalin!");
                }}
                className="flex-1 flex items-center justify-center gap-2 bg-[#435370] text-white py-3.5 rounded-2xl font-bold text-sm shadow-xl shadow-[#435370]/30 active:scale-95 transition-all"
            >
                <IoCopyOutline size={18} /> Salin Link
            </button>
            <button 
                onClick={() => setShowShareModal(true)}
                className="flex items-center justify-center gap-2 bg-white text-gray-700 border border-gray-200 py-3.5 px-6 rounded-2xl font-bold text-sm shadow-sm active:scale-95 transition-all"
            >
                <IoShareSocialOutline size={18} /> Bagikan
            </button>
        </div>

        {/* Link Profile Card */}
        <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm mb-6">
            <div className="flex items-center justify-between mb-3">
                <h3 className="text-gray-900 text-sm font-bold">Link publik anda</h3>
            </div>
            
            <div className="bg-[#f8f9fa] rounded-xl p-3 mb-2 border border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors"
                 onClick={() => window.open(`/${displayUsername}`, '_blank')}
            >
                {/* Tampilan link sekarang dinamis mengikuti domain */}
                <p className="text-center text-[#435370] text-sm font-mono font-bold truncate">
                    {publicUrl}/{displayUsername}
                </p>
            </div>
            <p className="text-gray-400 text-[10px] text-center font-medium">
                Bagikan link ini ke audiens anda
            </p>
        </div>
      </div>

      {/* --- SHARE MODAL --- */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setShowShareModal(false)}>
          <div className="bg-white rounded-t-3xl w-full max-w-md p-6 animate-in slide-in-from-bottom duration-300" onClick={(e) => e.stopPropagation()}>
            
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-gray-800">Bagikan Profil</h3>
              <button onClick={() => setShowShareModal(false)} className="text-gray-400 hover:text-gray-600 active:scale-95 transition-all">
                <IoClose size={28} />
              </button>
            </div>

            {/* Share Options */}
            <div className="flex flex-col gap-3">
              
              {/* WhatsApp */}
              <button 
                onClick={handleShareWhatsApp}
                className="flex items-center gap-4 p-4 rounded-2xl bg-[#25D366]/10 hover:bg-[#25D366]/20 active:scale-[0.98] transition-all border border-[#25D366]/20"
              >
                <div className="w-12 h-12 rounded-full bg-[#25D366] flex items-center justify-center">
                  <IoLogoWhatsapp size={24} className="text-white" />
                </div>
                <div className="flex-1 text-left">
                  <p className="font-bold text-gray-800">WhatsApp</p>
                  <p className="text-xs text-gray-500">Bagikan via WhatsApp</p>
                </div>
              </button>

              {/* Twitter/X */}
              <button 
                onClick={handleShareTwitter}
                className="flex items-center gap-4 p-4 rounded-2xl bg-black/10 hover:bg-black/20 active:scale-[0.98] transition-all border border-black/20"
              >
                <div className="w-12 h-12 rounded-full bg-black flex items-center justify-center">
                  <BsTwitterX size={24} className="text-white" />
                </div>
                <div className="flex-1 text-left">
                  <p className="font-bold text-gray-800">X (Twitter)</p>
                  <p className="text-xs text-gray-500">Tweet profil anda</p>
                </div>
              </button>

            </div>

            {/* Cancel Button */}
            <button 
              onClick={() => setShowShareModal(false)}
              className="w-full mt-4 py-3 rounded-2xl bg-gray-100 text-gray-700 font-bold active:scale-[0.98] transition-all"
            >
              Batal
            </button>

          </div>
        </div>
      )}

      <BottomNavigation />
    </div>
  );
}