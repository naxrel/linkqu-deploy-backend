"use client";

import { useState, useEffect, Suspense } from "react"; // Tambah Suspense
import { useRouter, useSearchParams } from "next/navigation";
import { IoArrowBack } from "react-icons/io5";
import DeleteModal from "../../../../components/deleteModal";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

// 1. Ubah nama jadi Form (Bukan Default Export)
function EditTextForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const itemId = searchParams.get("id");

  const [showModal, setShowModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  
  const [userId, setUserId] = useState<number | null>(null);
  const [userEmail, setUserEmail] = useState("");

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
            body: JSON.stringify({ email }) 
        });
        const data = await res.json();
        const item = data.find((i: any) => i.id === Number(itemId));
        if (item) {
            setTitle(item.title);
            setDescription(item.url?.String || ""); 
        }
    } catch(e) { console.error(e); }
  };

  const handleSave = async () => {
    if (!title && !description) return alert("Isi minimal Judul atau Deskripsi");
    setIsLoading(true);

    try {
        const endpoint = itemId ? "/api/page-items/update" : "/api/page-items/add";
        const payload = itemId 
            ? { id: Number(itemId), userId, type: "text", title, url: description, thumbnailUrl: "" }
            : { email: userEmail, type: "text", title: title || "Tanpa Judul", url: description, thumbnailUrl: "" };

        const res = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        if (res.ok) router.push("/mypage/manage");
    } catch(e) { console.error(e); } 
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
        <button onClick={() => router.back()} className="absolute left-6 flex items-center gap-1 text-[#435370] font-bold text-sm active:opacity-60 transition-opacity">
          <IoArrowBack size={18} />
          <span>Kembali</span>
        </button>
        <h1 className="text-2xl font-bold text-black tracking-tight">{itemId ? "Edit Text" : "Tambah Text"}</h1>
      </div>

      <div className="px-6 mt-6 flex flex-col gap-4">
        <div className="bg-white rounded-[2rem] p-6 shadow-sm">
          <label className="block text-[#9ca3af] font-bold text-[16px] mb-3">Judul</label>
          <input 
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-[#f3f4f6] rounded-xl px-4 py-3 text-black font-medium outline-none focus:ring-2 focus:ring-[#435370]/20 transition-all"
          />
        </div>

        <div className="bg-white rounded-[2rem] p-6 shadow-sm">
          <label className="block text-[#9ca3af] font-bold text-[16px] mb-3">Deskripsi</label>
          <textarea 
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full h-32 bg-[#f3f4f6] rounded-xl px-4 py-3 text-black font-medium outline-none resize-none focus:ring-2 focus:ring-[#435370]/20 transition-all"
          />
        </div>

        {itemId && (
            <div className="mt-4 flex justify-center">
            <button onClick={() => setShowModal(true)} className="px-8 py-2.5 rounded-lg border border-red-500 text-red-500 font-bold text-sm hover:bg-red-50 transition-colors shadow-sm">Hapus</button>
            </div>
        )}
      </div>

      <div className="fixed bottom-8 left-0 right-0 px-6">
        <button onClick={handleSave} disabled={isLoading} className="w-full bg-[#435370] text-white font-bold text-[18px] py-3.5 rounded-full shadow-xl shadow-[#435370]/30 active:scale-[0.98] transition-all disabled:opacity-70">
          {isLoading ? "Menyimpan..." : "Simpan"}
        </button>
      </div>
    </div>
  );
}

// 2. Export Default dengan Suspense
export default function EditTextPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <EditTextForm />
    </Suspense>
  );
}