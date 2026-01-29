"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { 
  IoArrowBack, 
  IoImageOutline, 
  IoCloudUploadOutline, 
  IoClose 
} from "react-icons/io5";

// --- Reusable Color Picker Component ---
type ColorPickerProps = {
  label: string;
  color: string;
  onChange: (newColor: string) => void;
};

const ColorPicker = ({ label, color, onChange }: ColorPickerProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col gap-2">
      <label className="text-black font-semibold text-sm">{label}</label>
      <div 
        onClick={() => inputRef.current?.click()}
        className="flex items-center gap-3 bg-white border-2 border-gray-200 rounded-xl p-2 pr-4 cursor-pointer hover:border-[#409eff] transition-colors relative shadow-sm"
      >
        {/* Color Preview Box */}
        <div 
          className="h-8 w-12 rounded shadow-sm border border-black/10" 
          style={{ backgroundColor: color }}
        ></div>
        
        {/* Hex Text */}
        <span className="text-black font-medium font-mono text-sm uppercase">
          {color}
        </span>

        {/* Hidden Native Input */}
        <input 
          ref={inputRef}
          type="color" 
          value={color}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
        />
      </div>
    </div>
  );
};

export default function PageAppearance() {
  const router = useRouter();
  const { data: session } = useSession();
  
  // State Management
  const [description, setDescription] = useState("wong liyo reti opo");
  const [bannerColor, setBannerColor] = useState("#E0B2B2"); // Hijau mint muda (di mockup agak beda warnanya tapi hex-nya ini)
  const [textColor, setTextColor] = useState("#000000");
  const [btnColor, setBtnColor] = useState("#83F9E3");

  const userImage = session?.user?.image || "https://i.pravatar.cc/150?img=11";

  return (
    <div className="min-h-screen bg-[#f2f3f5] font-sans pb-32">
      
      {/* --- Header --- */}
      <div className="relative px-6 pt-8 pb-6">
        <button 
          onClick={() => router.back()} 
          className="flex items-center gap-1 text-[#435370] font-semibold text-sm active:opacity-60 transition-opacity w-fit mb-4"
        >
          <IoArrowBack size={20} />
          <span>Kembali</span>
        </button>
        
        <h1 className="text-2xl font-bold text-black tracking-tight">
          Tampilan Halaman
        </h1>
      </div>

      <div className="px-6 flex flex-col gap-8">
        
        {/* --- Top Section: Banner & Profile --- */}
        <div className="flex gap-4">
          
          {/* 1. Banner Upload Area */}
          <div className="flex-1 flex flex-col gap-2">
            <span className="text-black font-semibold text-sm">Banner</span>
            <div className="relative bg-white rounded-2xl h-32 flex flex-col items-center justify-center p-4 border-2 border-dashed border-gray-300 hover:border-[#409eff] transition-colors group cursor-pointer shadow-sm">
              <IoImageOutline className="text-gray-400 text-3xl mb-2 group-hover:text-[#409eff] transition-colors" />
              <p className="text-[10px] text-gray-400 text-center leading-tight px-2">
                Disarankan 1200 x 628 px
              </p>

              {/* Upload Button Overlay */}
              <div className="absolute -bottom-3 -right-3">
                 <button className="h-10 w-10 bg-[#409eff] rounded-full flex items-center justify-center text-white shadow-lg shadow-[#409eff]/30 hover:scale-105 transition-transform">
                    <IoCloudUploadOutline size={20} />
                 </button>
              </div>
            </div>
          </div>

          {/* 2. Foto Profil Area */}
          <div className="flex flex-col gap-2 items-center">
             <span className="text-black font-semibold text-sm">Foto Profil</span>
             <div className="relative">
                <div className="h-24 w-24 rounded-full overflow-hidden border-2 border-white shadow-md">
                  <img src={userImage} alt="Profile" className="h-full w-full object-cover" />
                </div>
                {/* Delete Button Overlay */}
                <button className="absolute -top-1 -right-1 bg-red-500 text-white p-1.5 rounded-full shadow-lg hover:bg-red-600 transition-colors">
                  <IoClose size={14} />
                </button>
             </div>
          </div>
        </div>

        {/* --- Tentang (Description) --- */}
        <div className="flex flex-col gap-2">
          <label className="text-black font-semibold text-sm">Tentang</label>
          <textarea 
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tulis deskripsi singkat tentang Anda..."
            className="w-full h-28 p-4 rounded-xl border-2 border-gray-200 bg-white text-sm text-gray-800 placeholder:text-gray-400 focus:border-[#409eff] focus:ring-2 focus:ring-[#409eff]/10 outline-none resize-none shadow-sm transition-all"
          />
        </div>

        {/* --- Color Settings Grid --- */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-6">
           <ColorPicker 
              label="Warna Banner" 
              color={bannerColor} 
              onChange={setBannerColor} 
           />
           <ColorPicker 
              label="Warna Teks" 
              color={textColor} 
              onChange={setTextColor} 
           />
           <ColorPicker 
              label="Warna Tombol" 
              color={btnColor} 
              onChange={setBtnColor} 
           />
        </div>

      </div>

      {/* --- Save Button --- */}
      <div className="fixed bottom-6 left-0 right-0 px-6 flex justify-center">
        <button className="bg-[#435370] text-white font-semibold text-sm px-12 py-3.5 rounded-full shadow-xl shadow-[#435370]/30 active:scale-95 transition-transform">
          Simpan Perubahan
        </button>
      </div>

    </div>
  );
}