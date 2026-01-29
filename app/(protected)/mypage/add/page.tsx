"use client";

import { useRouter } from "next/navigation";
import { 
  IoArrowBack, 
  IoChevronForward, 
  IoImageOutline, 
  IoLinkOutline, 
  IoPlayCircleOutline, 
  IoTextOutline 
} from "react-icons/io5";

// --- Reusable Option Component ---
type SectionOptionProps = {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick?: () => void;
};

const SectionOption = ({ icon, title, description, onClick }: SectionOptionProps) => (
  <div 
    onClick={onClick}
    className="bg-white rounded-2xl p-5 flex items-center justify-between shadow-sm cursor-pointer hover:shadow-md active:scale-[0.99] transition-all"
  >
    <div className="flex items-center gap-5">
      {/* Icon Container (Blue accent) */}
      <div className="text-[#409eff] text-3xl">
        {icon}
      </div>
      
      {/* Text Content */}
      <div className="flex flex-col gap-0.5">
        <span className="text-gray-900 font-bold text-[15px]">{title}</span>
        <p className="text-gray-400 text-xs font-medium leading-tight">{description}</p>
      </div>
    </div>

    {/* Chevron Arrow */}
    <IoChevronForward className="text-gray-900 text-xl" />
  </div>
);

export default function AddSectionPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#f2f3f5] font-sans pb-10">
      
      {/* --- Header Section --- */}
      <div className="relative flex items-center justify-center px-6 pt-8 pb-8">
        <button 
          onClick={() => router.back()} 
          className="absolute left-6 flex items-center gap-1 text-[#435370] font-bold text-sm active:opacity-60 transition-opacity"
        >
          <IoArrowBack size={18} />
          <span>Kembali</span>
        </button>
        <h1 className="text-2xl font-bold text-black tracking-tight">Tambah Bagian</h1>
      </div>

      {/* --- Options List --- */}
      <div className="px-6 flex flex-col gap-4">
        
        {/* Item 1: Gambar -> /editor/image */}
        <SectionOption 
          icon={<IoImageOutline />} 
          title="Gambar" 
          description="Tambahkan gambar" 
          onClick={() => router.push('/mypage/editor/image')}
        />

        {/* Item 2: Tautan -> /editor/link */}
        <SectionOption 
          icon={<IoLinkOutline />} 
          title="Tautan" 
          description="Tambah pintasan cepat" 
          onClick={() => router.push('/mypage/editor/link')}
        />

        {/* Item 3: Video -> /editor/video */}
        <SectionOption 
          icon={<IoPlayCircleOutline />} 
          title="Video" 
          description="Putar video dari platform lain" 
          onClick={() => router.push('/mypage/editor/video')}
        />

        {/* Item 4: Text -> /editor/text */}
        <SectionOption 
          icon={<IoTextOutline />} 
          title="Text" 
          description="Tambah judul dan deskripsi" 
          onClick={() => router.push('/mypage/editor/text')}
        />

      </div>
    </div>
  );
}