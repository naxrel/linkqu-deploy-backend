"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { IoArrowBack, IoCloudUploadOutline } from "react-icons/io5";
import imageCompression from 'browser-image-compression';
import heic2any from 'heic2any';
import DeleteModal from "../../../../components/deleteModal";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

// --- 1. KOMPONEN UTAMA (Logic dipindah ke sini) ---
// Namanya kita ganti jadi 'EditImageForm' (bukan default export)
function EditImageForm() {
  const router = useRouter();
  const searchParams = useSearchParams(); // <- Ini aman karena dibungkus Suspense nanti
  const itemId = searchParams.get("id");

  const [showModal, setShowModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  
  const [title, setTitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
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
        const res = await fetch(`${API_BASE_URL}/api/page-items`, { method: "POST", body: JSON.stringify({ email }) });
        const data = await res.json();
        const item = data.find((i: any) => i.id === Number(itemId));
        if (item) {
            setTitle(item.title);
            setImageUrl(item.thumbnailUrl?.String || "");
        }
    } catch(e) {}
  };

const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const originalFile = e.target.files?.[0];
    if (!originalFile) return;

    setIsUploading(true);
    setUploadMessage("Memproses gambar...");

    try {
      let fileToProcess = originalFile;

      // --- TAHAP 1: DETEKSI & KONVERSI HEIC (iPhone) ---
      const isHEIC = originalFile.type === 'image/heic' || 
                     originalFile.type === 'image/heif' ||
                     originalFile.name.toLowerCase().endsWith('.heic') ||
                     originalFile.name.toLowerCase().endsWith('.heif');

      if (isHEIC) {
        setUploadMessage("Konversi format iPhone...");
        try {
          // Ubah HEIC jadi JPEG dulu biar bisa dibaca library kompresi
          const convertedBlob = await heic2any({
            blob: originalFile,
            toType: "image/jpeg",
            quality: 0.8
          });
          
          // Handle jika return array (jarang, tapi mungkin)
          const blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
          
          // Bungkus jadi File object lagi
          fileToProcess = new File([blob], "temp.jpg", { type: "image/jpeg" });
        } catch (e) {
          console.error("Gagal convert HEIC:", e);
          throw new Error("Gagal membaca format HEIC");
        }
      }

      // --- TAHAP 2: KOMPRESI & UBAH KE WEBP ---
      setUploadMessage("Mengompresi ke WebP...");
      
      const options = {
        maxSizeMB: 0.5,           // Max 500KB
        maxWidthOrHeight: 1280,   // Resize
        useWebWorker: true,
        fileType: "image/webp"    // Paksa jadi WebP
      };

      const compressedFile = await imageCompression(fileToProcess, options);

      // --- TAHAP 3: PREVIEW LOKAL (Instant Feedback) ---
      // Pakai compressedFile yang sudah jadi WebP buat preview
      const localUrl = URL.createObjectURL(compressedFile);
      setImageUrl(localUrl);

      // --- TAHAP 4: UPLOAD ---
      setUploadMessage("Mengupload...");
      const formData = new FormData();
      
      // PENTING: Rename jadi .webp biar Backend & R2 tau ini WebP
      formData.append("file", compressedFile, "image.webp");

      const res = await fetch(`${API_BASE_URL}/api/upload`, { 
        method: "POST", 
        body: formData 
      });
      
      const data = await res.json();
      
      if (res.ok) {
        setUploadMessage("Upload berhasil!");
        setImageUrl(data.url); // Tukar URL lokal dengan URL R2
        setTimeout(() => setUploadMessage(""), 2000);
      } else {
        throw new Error(data.message || "Gagal upload");
      }

    } catch (err: any) {
      console.error("Error:", err);
      setUploadMessage(err.message || "Terjadi kesalahan");
      // Kembalikan preview kosong jika gagal
      setImageUrl("");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSave = async () => {
    if (!imageUrl) return alert("Pilih gambar terlebih dahulu");
    setIsLoading(true);

    try {
        const endpoint = itemId ? "/api/page-items/update" : "/api/page-items/add";
        const payload = itemId 
            ? { id: Number(itemId), userId, type: "image", title, url: "", thumbnailUrl: imageUrl }
            : { email: userEmail, type: "image", title: title || "Image", url: "", thumbnailUrl: imageUrl };

        const res = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        if (res.ok) router.push("/mypage/manage");
    } catch(e) {} 
    finally { setIsLoading(false); }
  };

  const handleDelete = async () => {
    if (!itemId) return;
    await fetch(`${API_BASE_URL}/api/page-items/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: Number(itemId), email: userEmail }),
    });
    router.push("/mypage/manage");
  };

  return (
    <div className="min-h-screen bg-[#f2f3f5] font-sans pb-28">
      <DeleteModal isOpen={showModal} onClose={() => setShowModal(false)} onConfirm={handleDelete} />

      <div className="relative px-6 pt-8 pb-4 flex items-center justify-center">
        <button onClick={() => router.back()} className="absolute left-6 flex items-center gap-1 text-[#435370] font-bold text-sm active:opacity-60 transition-opacity">
          <IoArrowBack size={18} />
          <span>Kembali</span>
        </button>
        <h1 className="text-2xl font-bold text-black tracking-tight">{itemId ? "Edit Gambar" : "Tambah Gambar"}</h1>
      </div>

      <div className="px-6 mt-6 flex flex-col gap-6">
        {uploadMessage && (
          <div className={`p-3 rounded-xl text-center text-sm font-semibold ${uploadMessage.includes('berhasil') ? 'bg-green-100 text-green-700' : uploadMessage.includes('Memproses') ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'}`}>
            {uploadMessage}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label className="text-black font-bold text-[15px]">Judul (Opsional)</label>
          <input 
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Beri nama gambar ini..."
            className="w-full bg-white rounded-2xl px-4 py-3.5 text-black font-medium outline-none shadow-sm"
          />
        </div>

        <div className="flex flex-col items-center gap-6">
          <div 
            onClick={() => fileInputRef.current?.click()}
            className="w-full aspect-square max-w-[320px] rounded-3xl overflow-hidden shadow-sm relative group bg-white cursor-pointer border-2 border-dashed border-gray-300 flex items-center justify-center"
          >
             {imageUrl ? (
                 <img src={imageUrl} alt="Preview" className={`w-full h-full object-cover ${isUploading ? 'opacity-50' : ''}`} />
             ) : (
                 <div className="flex flex-col items-center text-gray-400">
                    <IoCloudUploadOutline size={48} />
                    <span className="text-xs font-bold mt-2">Ketuk untuk upload</span>
                 </div>
             )}
             
             {isUploading && <div className="absolute inset-0 flex items-center justify-center"><div className="animate-spin h-8 w-8 border-4 border-[#435370] rounded-full border-t-transparent"></div></div>}
             <input type="file" ref={fileInputRef} onChange={handleUpload} className="hidden" accept="image/*" />
          </div>

          {itemId && (
            <button onClick={() => setShowModal(true)} className="px-8 py-2 rounded-lg border border-red-500 text-red-500 font-bold text-sm hover:bg-red-50 transition-colors">
                Hapus Bagian Ini
            </button>
          )}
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

// --- 2. EXPORT DEFAULT (PEMBUNGKUS/WRAPPER) ---
// Ini yang dibaca Next.js. Wajib ada Suspense.
export default function EditImagePage() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center text-[#435370]">Loading Editor...</div>}>
      <EditImageForm />
    </Suspense>
  );
}