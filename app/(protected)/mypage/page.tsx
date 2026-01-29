"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import { IoLink, IoImage, IoVideocam, IoAdd, IoSettingsSharp } from "react-icons/io5";
import BottomNavigation from "../../components/BottomNavigation";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

// Tipe Data Item
type PageItem = {
  id: number;
  type: "link" | "image" | "video" | "text";
  title: string;
  url?: { String: string, Valid: boolean };
  thumbnailUrl?: { String: string, Valid: boolean };
  sortOrder: number;
};

export default function MyPagePreview() {
  const router = useRouter();
  const { data: session } = useSession();

  // --- STATE ---
  const [profile, setProfile] = useState({ username: "loading...", image: "" });
  const [pageItems, setPageItems] = useState<PageItem[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(true);

  // --- FETCH DATA LOGIC ---
  useEffect(() => {
    const fetchAllData = async () => {
      try {
        const storedSession = localStorage.getItem("user_session");
        let emailToFetch = "";

        if (storedSession) {
          const parsed = JSON.parse(storedSession);
          emailToFetch = parsed.email;
          setProfile({
            username: parsed.username || "user",
            image: parsed.photoUrl || "",
          });
        } else if (session?.user?.email) {
          emailToFetch = session.user.email;
        }

        if (!emailToFetch) return;

        // Fetch Profile
        const resProfile = await fetch(`${API_BASE_URL}/api/check-email`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: emailToFetch }),
        });
        const dataProfile = await resProfile.json();
        
        if (dataProfile.exists && dataProfile.user) {
           const newProfile = {
              username: dataProfile.user.username,
              image: dataProfile.user.photoUrl?.String || dataProfile.user.photoUrl || session?.user?.image || "",
           };
           setProfile(newProfile);
           if (storedSession) {
               const parsed = JSON.parse(storedSession);
               localStorage.setItem("user_session", JSON.stringify({ ...parsed, ...newProfile, photoUrl: newProfile.image }));
           }
        }

        // Fetch Items
        const resItems = await fetch(`${API_BASE_URL}/api/page-items`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: emailToFetch }),
        });
        const dataItems = await resItems.json();
        setPageItems(Array.isArray(dataItems) ? dataItems : []);

      } catch (err) {
        console.error("Gagal load data:", err);
      } finally {
        setIsLoadingItems(false);
      }
    };

    fetchAllData();
  }, [session]);

  const displayImage = profile.image || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png";

  const handleActionButton = () => {
    if (pageItems.length === 0) {
        router.push('/mypage/add');
    } else {
        router.push('/mypage/manage');
    }
  };

  const getYoutubeEmbedUrl = (url: string) => {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? `https://www.youtube.com/embed/${match[2]}` : null;
  };

  const renderItem = (item: PageItem) => {
    switch (item.type) {
        case 'link':
            return (
                <div 
                    key={item.id} 
                    onClick={() => item.url?.Valid && window.open(item.url.String, '_blank')}
                    className="w-full bg-white border border-gray-200 p-3 rounded-lg shadow-sm flex items-center gap-3 hover:bg-gray-50 transition-colors cursor-pointer active:scale-[0.99]"
                >
                    <div className="h-10 w-10 bg-gray-100 rounded flex items-center justify-center text-gray-500 overflow-hidden">
                        {item.thumbnailUrl?.Valid && item.thumbnailUrl.String ? (
                            <img src={item.thumbnailUrl.String} alt="" className="w-full h-full object-cover" />
                        ) : (
                            <IoLink />
                        )}
                    </div>
                    <span className="text-sm font-semibold text-gray-800 line-clamp-1">{item.title}</span>
                </div>
            );
        case 'image':
            return (
                <div key={item.id} className="w-full rounded-lg overflow-hidden shadow-sm border border-gray-200 bg-white">
                    {item.thumbnailUrl?.Valid ? (
                        <img src={item.thumbnailUrl.String} alt={item.title} className="w-full h-auto object-cover" />
                    ) : (
                        <div className="w-full h-32 bg-gray-100 flex items-center justify-center text-gray-400">
                            <IoImage size={32} />
                        </div>
                    )}
                    {item.title && <div className="p-2 text-xs text-center font-medium text-gray-600 bg-white">{item.title}</div>}
                </div>
            );
        case 'text':
            return (
                <div key={item.id} className="w-full bg-transparent p-2 text-center flex flex-col gap-1">
                    {item.title && item.title !== "Tanpa Judul" && (
                         <h3 className="text-sm font-bold text-gray-900 break-words">{item.title}</h3>
                    )}
                    {item.url?.Valid && (
                        <p className="text-xs text-gray-600 font-medium break-words whitespace-pre-wrap leading-relaxed">
                            {item.url.String}
                        </p>
                    )}
                </div>
            );
        case 'video':
             const embedUrl = getYoutubeEmbedUrl(item.url?.String || "");
             return (
                <div key={item.id} className="w-full bg-black rounded-lg overflow-hidden aspect-video relative shadow-sm">
                    {embedUrl ? (
                        <iframe 
                            src={embedUrl} 
                            title={item.title}
                            className="w-full h-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                            allowFullScreen
                        ></iframe>
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-white gap-2 p-4 text-center">
                            <IoVideocam size={32} />
                            <span className="text-xs font-medium opacity-80 break-all">{item.url?.String || "Video tidak ditemukan"}</span>
                        </div>
                    )}
                </div>
            );
        default: return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#f2f3f5] font-sans pb-28 flex flex-col items-center">
      
      {/* Header (Hanya muncul di Desktop agar user tahu ini mode edit) */}
      <div className="hidden md:block pt-8 pb-6">
        <h1 className="text-2xl font-bold text-black tracking-tight">Halaman Saya</h1>
      </div>

      {/* --- Responsive Container --- */}
      {/* Logic CSS:
         1. Default (Mobile): w-full, border-0, rounded-none, shadow-none, bg-transparent.
         2. md (Desktop): w-[340px], aspect-[9/16], border-[8px], rounded-[30px], shadow-2xl, bg-white.
      */}
      <div className={`
        relative overflow-hidden flex flex-col
        w-full h-full md:h-auto md:w-[85%] md:max-w-[340px] md:aspect-[9/16] 
        bg-[#f2f3f5] md:bg-white 
        border-0 md:border-[8px] md:border-black/90 
        rounded-none md:rounded-[30px] 
        shadow-none md:shadow-2xl
      `}>
        
        {/* Notch (Hanya muncul di Desktop) */}
        <div className="hidden md:block absolute top-0 left-1/2 -translate-x-1/2 w-1/3 h-5 bg-black/90 rounded-b-xl z-20"></div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto no-scrollbar w-full pt-6 md:pt-12 pb-8 px-5 flex flex-col items-center gap-4">
            
            {/* Profile Section */}
            <div className="flex flex-col items-center gap-2 mb-2 shrink-0">
                <img 
                    src={displayImage} 
                    alt="Profile" 
                    className="h-24 w-24 md:h-20 md:w-20 rounded-full object-cover border border-gray-200 bg-gray-50 shadow-sm"
                    onError={(e) => { (e.target as HTMLImageElement).src = "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"; }}
                />
                <span className="font-bold text-black text-lg md:text-sm">@{profile.username}</span>
                
            </div>

            {/* Loading */}
            {isLoadingItems && <div className="text-gray-400 text-xs animate-pulse mt-4">Memuat konten...</div>}

            {/* Empty State */}
            {!isLoadingItems && pageItems.length === 0 && (
                <div className="flex flex-col items-center justify-center mt-10 opacity-40 gap-2">
                    <div className="w-12 h-12 border-2 border-dashed border-gray-400 rounded-lg"></div>
                    <span className="text-[10px] text-gray-500 mt-2">Belum ada konten</span>
                </div>
            )}

            {/* Content List */}
            {!isLoadingItems && pageItems.length > 0 && (
                <div className="w-full flex flex-col gap-3 pb-10">
                    {pageItems.map((item) => renderItem(item))}
                </div>
            )}

        </div>
      </div>

      {/* Action Button (Fixed Bottom di Mobile, Relative di Desktop) */}
      <div className="fixed bottom-24 md:static md:mt-10 w-full px-6 md:px-0 md:w-[340px] z-50">
        <button 
          onClick={handleActionButton}
          disabled={isLoadingItems}
          className="w-full bg-[#435370] text-white font-bold text-[16px] py-3.5 rounded-2xl shadow-xl shadow-[#435370]/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70"
        >
          {pageItems.length === 0 ? <><IoAdd size={22} /> Tambah Bagian</> : <><IoSettingsSharp size={20} /> Atur Bagian</>}
        </button>
      </div>

      <BottomNavigation />

      <style jsx>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}