"use client";

import { useState, useEffect, useRef, Suspense } from "react"; // Tambah Suspense
import { useRouter, useSearchParams } from "next/navigation";
import { IoArrowBack, IoCamera } from "react-icons/io5";
import DeleteModal from "../../../../components/deleteModal";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

// 1. Ubah nama jadi Form
function EditLinkForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const itemId = searchParams.get("id");
  
  const [showModal, setShowModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [thumbnail, setThumbnail] = useState("");
  const [userId, setUserId] = useState<number | null>(null);
  const [userEmail, setUserEmail] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sess = localStorage.getItem("user_session");
    if (sess) {
        const parsed = JSON.parse(sess);
        setUserId(parsed.id);
        setUserEmail(parsed.email);
        if (itemId) fetchItems(parsed.email);
    }
  }, [itemId]);

  const fetchItems = async (email: string) => {
    try {
        const res = await fetch(`${API_BASE_URL}/api/page-items`, {
            method: "POST",
            body: JSON.stringify({ email }),
        });
        const data = await res.json();
        const currentItem = data.find((i: any) => i.id === Number(itemId));
        if (currentItem) {
            setTitle(currentItem.title);
            setUrl(currentItem.url?.String || "");
            setThumbnail(currentItem.thumbnailUrl?.String || "");
        }
    } catch (err) { console.error(err); }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
        const res = await fetch(`${API_BASE_URL}/api/upload`, { method: "POST", body: formData });
        const data = await res.json();
        if (res.ok) setThumbnail(data.url);
    } catch (err) { alert("Gagal upload icon"); } 
    finally { setIsUploading(false); }
  };

  const handleSave = async () => {
    if (!title || !url) return alert("Judul dan Link wajib diisi");
    setIsLoading(true);

    try {
        const endpoint = itemId ? "/api/page-items/update" : "/api/page-items/add";
        const payload = itemId 
            ? { id: Number(itemId), userId, type: "link", title, url, thumbnailUrl: thumbnail }
            : { email: userEmail, type: "link", title, url, thumbnailUrl: thumbnail };

        const res = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        if (res.ok) router.push("/mypage/manage");
        else alert("Gagal menyimpan data");
    } catch (err) { console.error(err); } 
    finally { setIsLoading(false); }
  };

  const handleDelete = async () => {
    if (!itemId) return;
    try {
        await fetch(`${API_BASE_URL}/api/page-items/delete`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: Number(itemId), email: userEmail }),
        });
        setShowModal(false);
        router.push("/mypage/manage");
    } catch (err) { alert("Gagal menghapus"); }
  };

  return (
    <div className="min-h-screen bg-[#f2f3f5] font-sans pb-28">
      <DeleteModal isOpen={showModal} onClose={() => setShowModal(false)} onConfirm={handleDelete} />

      <div className="relative px-6 pt-8 pb-4 flex items-center justify-center">
        <button onClick={() => router.back()} className="absolute left-6 flex items-center gap-1 text-[#435370] font-bold text-sm active:opacity-60">
          <IoArrowBack size={18} />
          <span>Kembali</span>
        </button>
        <h1 className="text-2xl font-bold text-black tracking-tight">{itemId ? "Edit Tautan" : "Tambah Tautan"}</h1>
      </div>

      <div className="px-6 mt-6 flex flex-col gap-8">
        <div className="flex gap-5 items-start">
            <div className="flex flex-col gap-3 w-[100px] flex-shrink-0">
                <div className="w-full aspect-square bg-white rounded-xl overflow-hidden shadow-sm p-1 relative cursor-pointer group" onClick={() => fileInputRef.current?.click()}>
                    <img 
                        src={thumbnail || "https://placehold.co/100x100"}
                        alt="Thumbnail"
                        className={`w-full h-full object-cover rounded-lg ${isUploading ? 'opacity-50' : ''}`}
                    />
                    {isUploading && <div className="absolute inset-0 flex items-center justify-center"><div className="animate-spin h-6 w-6 border-2 border-[#435370] rounded-full border-t-transparent"></div></div>}
                    {!isUploading && (
                        <div className="absolute inset-0 bg-black/10 group-hover:bg-black/20 flex items-center justify-center transition-all">
                            <IoCamera className="text-white opacity-0 group-hover:opacity-100" />
                        </div>
                    )}
                </div>
                <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept="image/*" />
                {itemId && (
                    <button onClick={() => setShowModal(true)} className="w-full py-1.5 rounded-lg border border-red-500 text-red-500 font-bold text-xs hover:bg-red-50 transition-colors">Hapus</button>
                )}
            </div>

            <div className="flex-1 flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                    <label className="text-black font-bold text-[14px]">Judul</label>
                    <input 
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Contoh: WhatsApp Saya"
                        className="w-full bg-white rounded-xl px-3 py-3 text-black font-bold outline-none shadow-sm"
                    />
                </div>
                
                <div className="flex flex-col gap-1.5">
                    <label className="text-black font-bold text-[14px]">Link URL</label>
                    <textarea 
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full bg-white rounded-xl px-3 py-3 text-black text-sm font-medium outline-none shadow-sm resize-none h-[80px]"
                    />
                </div>
            </div>
        </div>
      </div>

      <div className="fixed bottom-8 left-0 right-0 px-6">
        <button onClick={handleSave} disabled={isLoading || isUploading} className="w-full bg-[#435370] text-white font-bold text-[18px] py-3.5 rounded-full shadow-xl shadow-[#435370]/30 active:scale-[0.98] transition-all disabled:opacity-70">
          {isLoading ? "Menyimpan..." : "Simpan"}
        </button>
      </div>
    </div>
  );
}

// 2. Export Default dengan Suspense
export default function EditLinkPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <EditLinkForm />
    </Suspense>
  );
}