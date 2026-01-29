"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { IoArrowBack, IoCamera, IoSaveOutline, IoClose, IoCheckmark } from "react-icons/io5";
import Cropper from "react-easy-crop";
import heic2any from "heic2any";
import getCroppedImg from "../../../utils/cropImage";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

// --- Reusable Input Component ---
type InputFieldProps = {
  label: string;
  value: string;
  name: string;
  type?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
};

const InputField = ({ label, value, name, type = "text", onChange, disabled = false }: InputFieldProps) => (
  <div className="flex flex-col gap-2">
    <label className="text-brand-dark font-medium text-[15px]">{label}</label>
    <input
      name={name}
      type={type}
      value={value}
      onChange={onChange}
      disabled={disabled}
      className="w-full bg-white rounded-xl px-4 py-3 text-brand-text font-semibold outline-none focus:ring-2 focus:ring-[#435370]/20 transition-all shadow-sm placeholder-gray-300 disabled:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-500 text-gray-800"
    />
  </div>
);

export default function EditProfilePage() {
  const router = useRouter();
  const { data: session } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // State Data Form
  const [formData, setFormData] = useState({
    name: "",
    username: "",
    email: "",
    address: "",
    image: "",
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });

  // --- CROPPER STATE ---
  const [imageSrc, setImageSrc] = useState<string | null>(null); // URL sementara gambar yang dipilih
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);

  // 1. Load Data Awal
  useEffect(() => {
    const storedSession = localStorage.getItem("user_session");
    if (storedSession) {
      const parsed = JSON.parse(storedSession);
      setFormData({
        name: parsed.name || "",
        username: parsed.username || "",
        email: parsed.email || "",
        address: parsed.address || "",
        image: parsed.photoUrl || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png",
      });
      fetchLatestData(parsed.email);
    } else if (session?.user) {
      setFormData((prev) => ({
        ...prev,
        name: session.user?.name || "",
        email: session.user?.email || "",
        image: session.user?.image || "",
      }));
      if(session.user?.email) fetchLatestData(session.user.email);
    }
  }, [session]);

  const fetchLatestData = async (email: string) => {
    try {
        const res = await fetch(`${API_BASE_URL}/api/check-email`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (data.exists && data.user) {
            setFormData(prev => ({
                ...prev,
                name: data.user.name,
                username: data.user.username,
                address: data.user.address?.String || data.user.address || "",
                image: data.user.photoUrl?.String || data.user.photoUrl || prev.image
            }));
        }
    } catch (err) {
        console.error(err);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // --- STEP 1: PILIH FILE & BUKA MODAL ---
const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const originalFile = e.target.files[0];

      // Validasi ukuran file maksimal 5MB
      if (originalFile.size > 5 * 1024 * 1024) {
        setMessage({ text: "File terlalu besar! Maksimal 5MB.", type: "error" });
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      try {
        setMessage({ text: "Memproses gambar...", type: "success" });

        // Deteksi format HEIC/HEIF (iPhone)
        const isHEIC = originalFile.type === 'image/heic' || 
                       originalFile.type === 'image/heif' ||
                       originalFile.name.toLowerCase().endsWith('.heic') ||
                       originalFile.name.toLowerCase().endsWith('.heif');

        let fileToProcess: File | Blob = originalFile;

        // Jika HEIC, konversi ke JPEG dulu
        if (isHEIC) {
          try {
            const convertedBlob = await heic2any({
              blob: originalFile,
              toType: "image/jpeg",
              quality: 0.9
            });

            // heic2any bisa return array of blobs, ambil yang pertama
            fileToProcess = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
          } catch (conversionError) {
            console.error("HEIC conversion error:", conversionError);
            setMessage({ 
              text: "Gagal mengkonversi HEIC. Coba gunakan format JPG/PNG.", 
              type: "error" 
            });
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
          }
        }

        // Load file (sudah JPG/PNG atau hasil konversi HEIC) ke cropper
        const reader = new FileReader();
        
        reader.addEventListener("load", () => {
          setImageSrc(reader.result?.toString() || "");
          setIsCropModalOpen(true);
          setMessage({ text: "", type: "" });
        });

        reader.addEventListener("error", () => {
          setMessage({ text: "Gagal membaca file gambar.", type: "error" });
        });

        reader.readAsDataURL(fileToProcess);

      } catch (error: any) {
        console.error("Error loading image:", error);
        setMessage({ 
          text: error?.message || "Gagal memproses file gambar.", 
          type: "error" 
        });
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    }
  };

  const onCropComplete = (croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  };

  // --- STEP 2: PROSES CROP & UPLOAD ---
  const handleCropAndUpload = async () => {
    if (!imageSrc || !croppedAreaPixels) return;

    try {
      setIsCropModalOpen(false);
      setIsUploading(true);

      // 1. Crop gambar - getCroppedImg otomatis return WebP (quality 0.8)
      const croppedBlob = await getCroppedImg(imageSrc, croppedAreaPixels);
      
      if (!croppedBlob) throw new Error("Gagal memotong gambar");

      // 2. Siapkan Form Data
      const uploadData = new FormData();
      
      // Upload sebagai WebP (hemat storage ~30-50% vs JPEG, ~80% vs PNG)
      uploadData.append("file", croppedBlob, `profile-${Date.now()}.webp`); 

      // 3. Upload ke Backend
      const res = await fetch(`${API_BASE_URL}/api/upload`, {
          method: "POST",
          body: uploadData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Gagal upload gambar");

      // 4. Update Preview
      setFormData(prev => ({ ...prev, image: data.url }));
      setMessage({ text: "Foto berhasil diupdate (Siap disimpan).", type: "success" });

    } catch (e: any) {
      console.error(e);
      setMessage({ text: "Gagal upload: " + e.message, type: "error" });
    } finally {
      setIsUploading(false);
      // Reset input file biar bisa pilih file yang sama lagi kalau mau
      if (fileInputRef.current) fileInputRef.current.value = ""; 
    }
  };

  // --- SAVE PROFILE (Final Update to DB) ---
  const handleSave = async () => {
    setIsLoading(true);
    setMessage({ text: "", type: "" });

    try {
      const res = await fetch(`${API_BASE_URL}/api/update-profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.email,
          name: formData.name,
          username: formData.username,
          address: formData.address,
          photoUrl: formData.image 
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Gagal update profil");

      const newSessionData = {
        id: data.user.id,
        name: data.user.name,
        username: data.user.username,
        email: data.user.email,
        photoUrl: data.user.photoUrl?.String || data.user.photoUrl,
        address: data.user.address?.String || data.user.address,
        isLoggedIn: true
      };
      localStorage.setItem("user_session", JSON.stringify(newSessionData));

      setMessage({ text: "Profil berhasil diperbarui!", type: "success" });
      setTimeout(() => router.push("/dashboard"), 1500);

    } catch (err: any) {
      setMessage({ text: err.message, type: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f2f3f5] font-sans pb-10">
      
      {/* Header */}
      <div className="relative flex items-center justify-center px-6 pt-8 pb-6">
        <button 
          onClick={() => router.back()} 
          className="absolute left-6 flex items-center gap-1 text-gray-700 font-bold text-sm active:opacity-60 transition-opacity"
        >
          <IoArrowBack size={18} />
          <span>Kembali</span>
        </button>
        <h1 className="text-2xl font-bold text-black tracking-tight">Edit Profil</h1>
      </div>

      <div className="px-6 flex flex-col gap-6">
        {message.text && (
            <div className={`p-3 rounded-xl text-center text-sm font-semibold ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                {message.text}
            </div>
        )}

        {/* --- Avatar Section --- */}
        <div className="flex justify-center mb-2">
          <div className="relative">
            <div className="h-32 w-32 rounded-full overflow-hidden border-4 border-white shadow-sm bg-gray-200">
              <img 
                src={formData.image || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"} 
                alt="Profile" 
                className={`h-full w-full object-cover ${isUploading ? 'opacity-50 blur-sm' : ''}`}
              />
              {isUploading && (
                <div className="absolute inset-0 flex items-center justify-center z-10">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#435370]"></div>
                </div>
              )}
            </div>

            {/* Hidden Input */}
            <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileSelect} // Ubah handler ke handleFileSelect
                accept="image/*"
                className="hidden"
            />

            {/* Trigger Button */}
            <button 
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="absolute bottom-0 right-0 bg-[#435370] text-white p-2 rounded-full border-[3px] border-[#f2f3f5] shadow-sm active:scale-95 transition-transform hover:bg-[#2c3647]"
            >
              <IoCamera size={20} />
            </button>
          </div>
        </div>

        {/* Form Fields */}
        <div className="flex flex-col gap-5">
          <InputField label="Nama" name="name" value={formData.name} onChange={handleChange} />
          <InputField label="Username" name="username" value={formData.username} onChange={handleChange} />
          <InputField label="Email" name="email" value={formData.email} type="email" onChange={handleChange} disabled={true} />
          <InputField label="Alamat" name="address" value={formData.address} onChange={handleChange} />
        </div>

        {/* Save Button */}
        <button 
            onClick={handleSave}
            disabled={isLoading || isUploading}
            className="mt-2 w-full bg-[#435370] text-white font-bold py-3.5 rounded-xl shadow-lg shadow-[#435370]/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70"
        >
            {isLoading ? "Menyimpan..." : <><IoSaveOutline size={20} /> Simpan Perubahan</>}
        </button>

        {/* Danger Zone */}
        <div className="mt-4 pt-6 border-t border-gray-200">
           <label className="text-gray-500 font-medium text-[15px] mb-2 block">Zona Bahaya</label>
           <button className="w-full bg-[#fff0f0] hover:bg-[#ffe5e5] text-red-500 border border-red-100 font-bold py-3 rounded-xl active:scale-[0.98] transition-all">Hapus Akun</button>
        </div>
      </div>

      {/* --- CROP MODAL (POP UP) --- */}
      {isCropModalOpen && imageSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col">
                
                {/* Modal Header */}
                <div className="flex justify-between items-center px-4 py-3 border-b">
                    <h3 className="font-bold text-gray-800">Sesuaikan Foto</h3>
                    <button onClick={() => setIsCropModalOpen(false)} className="text-gray-500 hover:text-gray-800">
                        <IoClose size={24} />
                    </button>
                </div>

                {/* Cropper Area */}
                <div className="relative w-full h-80 bg-gray-100">
                    <Cropper
                        image={imageSrc}
                        crop={crop}
                        zoom={zoom}
                        aspect={1} // PERSEGI (1:1)
                        onCropChange={setCrop}
                        onCropComplete={onCropComplete}
                        onZoomChange={setZoom}
                        showGrid={false}
                        cropShape="rect" // atau 'round' kalau mau preview bulat
                    />
                </div>

                {/* Controls */}
                <div className="px-6 py-4 flex flex-col gap-4">
                    <div className="flex flex-col gap-2">
                         <span className="text-xs text-gray-400 font-medium ml-1">Zoom</span>
                         <input
                            type="range"
                            value={zoom}
                            min={1}
                            max={3}
                            step={0.1}
                            aria-labelledby="Zoom"
                            onChange={(e) => setZoom(Number(e.target.value))}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#435370]"
                        />
                    </div>
                    
                    <button 
                        onClick={handleCropAndUpload}
                        className="w-full bg-[#435370] text-white font-bold py-3 rounded-xl active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                    >
                        <IoCheckmark size={20} /> Potong & Upload
                    </button>
                </div>
            </div>
        </div>
      )}

    </div>
  );
}