
"use client";

export const dynamic = "force-dynamic";
import { useState, useEffect } from "react";
import { useParams } from "next/navigation"; // Hook untuk menangkap [username] dari URL
import { IoLink, IoImage, IoVideocam, IoLogoGithub } from "react-icons/io5";

// Pastikan URL ini sesuai dengan IP VPS Anda
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

// --- TIPE DATA (Sesuai Struktur Database & Go) ---
type PageItem = {
  id: number;
  type: "link" | "image" | "video" | "text";
  title: string;
  // Struktur sql.NullString dari Backend Go ({ String: "...", Valid: true })
  url?: { String: string, Valid: boolean };
  thumbnailUrl?: { String: string, Valid: boolean };
  sortOrder: number;
};

type UserProfile = {
  name: string;
  username: string;
  photoUrl: { String: string, Valid: boolean } | string;
};

export default function PublicProfilePage() {
  // 1. Ambil Username dari URL (misal: linkqu.app/naxrel -> username="naxrel")
  const params = useParams(); 
  const username = params.username as string;

  // --- STATE MANAGEMENT ---
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [items, setItems] = useState<PageItem[]>([]);

  // ---------------------------------------------------------
  // 2. FETCH DATA UTAMA (Profil & Items)
  // ---------------------------------------------------------
  useEffect(() => {
    const fetchData = async () => {
      if (!username) return;
      
      try {
        const res = await fetch(`${API_BASE_URL}/api/public/page`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username }), // Kirim username ke backend
        });

        // Handle jika user tidak ditemukan (404)
        if (res.status === 404) {
          setNotFound(true);
          return;
        }

        const data = await res.json();
        
        // Simpan data ke state
        setProfile({
            name: data.user.name,
            username: data.user.username,
            photoUrl: data.user.photoUrl
        });
        setItems(data.items || []);

      } catch (err) {
        console.error("Error loading page:", err);
        setNotFound(true);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [username]);

  // ---------------------------------------------------------
  // 3. TRACKING ANALYTICS (View & Click)
  // ---------------------------------------------------------
  
  // A. Track Page View (Jalan sekali saat halaman dimuat)
  useEffect(() => {
    let isMounted = true; 
    const trackView = async () => {
      if (!username) return;
      try {
        // "Fire & Forget": Kita kirim request tapi tidak menunggu responsenya
        // agar tidak memperlambat loading user.
        await fetch(`${API_BASE_URL}/api/public/track-view`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username }),
        });
        console.log("Analytics: Page View +1");
      } catch (e) {
        // Silent error: Jangan ganggu user kalau analytics error
        console.error("Tracking view error", e);
      }
    };

    if (isMounted) trackView();
    return () => { isMounted = false; };
  }, [username]);

  // B. Track Link Click (Jalan saat item link diklik)
  const handleLinkClick = (item: PageItem) => {
    if (!item.url?.Valid) return;

    // 1. Buka Link DULUAN (Prioritas UX: User harus merasa cepat)
    window.open(item.url.String, '_blank');

    // 2. Kirim lapor ke backend di background
    try {
        fetch(`${API_BASE_URL}/api/public/track-click`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId: item.id }),
        });
        console.log("Analytics: Link Click +1 for item", item.id);
    } catch (e) {
        // Ignore error
    }
  };

  // ---------------------------------------------------------
  // 4. HELPER FUNCTIONS
  // ---------------------------------------------------------

  // Deteksi URL YouTube dan ubah jadi Embed Link
  const getYoutubeEmbedUrl = (url: string) => {
    if (!url) return null;
    // Regex sakti untuk menangkap ID Video dari berbagai format link YouTube
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? `https://www.youtube.com/embed/${match[2]}` : null;
  };

  // Handle Foto Profil (Fallback jika kosong/null)
  const getProfileImage = () => {
     if (!profile) return "";
     const url = typeof profile.photoUrl === 'object' && profile.photoUrl.Valid 
        ? profile.photoUrl.String 
        : (typeof profile.photoUrl === 'string' ? profile.photoUrl : "");
     
     return url || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png";
  };

  // ---------------------------------------------------------
  // 5. RENDER CONTENT ITEM
  // ---------------------------------------------------------
  const renderItem = (item: PageItem) => {
    switch (item.type) {
        case 'link':
            return (
                <div 
                    key={item.id} 
                    // Panggil fungsi tracking click di sini
                    onClick={() => handleLinkClick(item)} 
                    className="w-full bg-white hover:bg-gray-50 border border-gray-200 p-4 rounded-[1.5rem] shadow-sm flex items-center gap-4 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                    {/* Thumbnail Link */}
                    <div className="h-12 w-12 bg-gray-100 rounded-full flex items-center justify-center text-gray-500 overflow-hidden flex-shrink-0">
                        {item.thumbnailUrl?.Valid && item.thumbnailUrl.String ? (
                            <img src={item.thumbnailUrl.String} alt="" className="w-full h-full object-cover" />
                        ) : (
                            <IoLink size={20} />
                        )}
                    </div>
                    {/* Judul Link */}
                    <span className="text-sm font-bold text-gray-800 line-clamp-2 text-center flex-1">{item.title}</span>
                    {/* Spacer agar text benar-benar di tengah secara visual */}
                    <div className="w-12"></div> 
                </div>
            );

        case 'image':
            return (
                <div key={item.id} className="w-full rounded-[1.5rem] overflow-hidden shadow-sm border border-gray-200 bg-white">
                    {item.thumbnailUrl?.Valid ? (
                        <img src={item.thumbnailUrl.String} alt={item.title} className="w-full h-auto object-cover" />
                    ) : null}
                    {item.title && item.title !== "Image" && (
                        <div className="p-3 text-sm text-center font-medium text-gray-700 bg-white">{item.title}</div>
                    )}
                </div>
            );

        case 'text':
            return (
                <div key={item.id} className="w-full bg-transparent py-2 text-center flex flex-col gap-2">
                     {/* Judul Teks */}
                     {item.title && item.title !== "Tanpa Judul" && (
                         <h3 className="text-lg font-extrabold text-gray-900 break-words">{item.title}</h3>
                    )}
                    {/* Deskripsi: break-words biar ga luber, whitespace-pre biar enter kebaca */}
                    {item.url?.Valid && (
                        <p className="text-sm text-gray-600 font-medium break-words whitespace-pre-wrap leading-relaxed">
                            {item.url.String}
                        </p>
                    )}
                </div>
            );

        case 'video':
             const embedUrl = getYoutubeEmbedUrl(item.url?.String || "");
             return (
                <div key={item.id} className="w-full bg-black rounded-[1.5rem] overflow-hidden aspect-video relative shadow-md">
                    {embedUrl ? (
                        <iframe 
                            src={embedUrl} 
                            title={item.title}
                            className="w-full h-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                            allowFullScreen
                        ></iframe>
                    ) : (
                         // Fallback jika link video rusak/bukan youtube
                         <div className="w-full h-full flex flex-col items-center justify-center text-white">
                            <IoVideocam size={32} />
                            <span className="text-xs mt-2">Video tidak tersedia</span>
                        </div>
                    )}
                </div>
            );
        default: return null;
    }
  };

  // ---------------------------------------------------------
  // 6. LOADING & ERROR STATES
  // ---------------------------------------------------------
  if (isLoading) {
    return (
        <div className="min-h-screen bg-[#f2f3f5] flex items-center justify-center">
            <div className="animate-spin rounded-full h-10 w-10 border-4 border-[#435370] border-t-transparent"></div>
        </div>
    );
  }

  if (notFound || !profile) {
    return (
        <div className="min-h-screen bg-[#f2f3f5] flex flex-col items-center justify-center p-6 text-center">
            <h1 className="text-4xl font-bold text-gray-300 mb-4">User not found</h1>
            <p className="text-gray-400 text-sm mt-2">@{username} belum membuat halaman atau tidak ada.</p>
            <p className="text-gray-400 text-xs mt-6">Bisa jadi milikmu dengan mudah dengan mendaftar!</p>
        </div>
    );
  }

  // ---------------------------------------------------------
  // 7. MAIN LAYOUT (RESPONSIVE LOGIC)
  // ---------------------------------------------------------
  return (
    <div className="min-h-screen bg-[#f2f3f5] font-sans flex flex-col items-center justify-center">
        
        {/* CONTAINER UTAMA:
            - Mobile (< md): w-full, h-full (Full Screen Native App feel)
            - Desktop (>= md): Frame HP Mockup (border tebal, rounded, shadow)
        */}
        <div className={`
            relative overflow-hidden flex flex-col bg-[#f2f3f5] md:bg-white
            w-full min-h-screen 
            md:w-[380px] md:min-h-[750px] md:max-h-[850px] md:h-auto 
            md:border-[8px] md:border-black/90 md:rounded-[40px] md:shadow-2xl
        `}>
            
            {/* Notch (Hanya muncul di Desktop) */}
            <div className="hidden md:block absolute top-0 left-1/2 -translate-x-1/2 w-1/3 h-6 bg-black/90 rounded-b-xl z-20"></div>

            {/* Background Decoration (Gradient halus di atas) */}
            <div className="absolute top-0 left-0 right-0 h-64 bg-gradient-to-b from-[#435370]/10 to-transparent pointer-events-none z-0"></div>

            {/* Scrollable Content */}
            <div className="flex-1 w-full overflow-y-auto no-scrollbar px-6 py-12 flex flex-col items-center gap-6 z-10">
                
                {/* Profile Header */}
                <div className="flex flex-col items-center gap-3 mb-2 mt-4 md:mt-8">
                    <div className="p-1 bg-white rounded-full shadow-sm">
                        <img 
                            src={getProfileImage()} 
                            alt={profile.name} 
                            className="h-24 w-24 rounded-full object-cover"
                            onError={(e) => { (e.target as HTMLImageElement).src = "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"; }}
                        />
                    </div>
                    <div className="text-center">
                        <h1 className="text-xl font-bold text-gray-900">{profile.name}</h1>
                        <p className="text-gray-500 font-medium text-sm">@{profile.username}</p>
                    </div>
                </div>

                {/* Items List */}
                <div className="w-full flex flex-col gap-4 pb-10">
                    {items.map((item) => renderItem(item))}
                </div>

                {/* Footer Branding */}
                <div className="mt-auto py-6 flex flex-col items-center gap-1 opacity-50 hover:opacity-100 transition-opacity">
                     <span className="text-[10px] font-bold text-gray-400">POWERED BY</span>
                     <span className="text-xs font-black text-gray-600 tracking-widest">LINKQU</span>
                </div>

            </div>
        </div>

        {/* Desktop Only: Background Text (Biar gak sepi) */}

        {/* Style Hide Scrollbar */}
        <style jsx>{`
            .no-scrollbar::-webkit-scrollbar { display: none; }
            .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        `}</style>
    </div>
  );
}