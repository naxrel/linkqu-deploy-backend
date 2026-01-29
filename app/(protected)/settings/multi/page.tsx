"use client";

import { useRouter } from "next/navigation";
import { 
  IoArrowBack, 
  IoChevronForward, 
  IoGitNetworkOutline, // Icon untuk Manajemen Tim (mirip struktur organisasi)
  IoPersonOutline,      // Icon dasar untuk Manajemen Peran
  IoSettingsOutline     // Kita bisa kombinasi atau pakai salah satu
} from "react-icons/io5";

// --- Reusable Menu Item Component ---
type AdminMenuItemProps = {
  icon: React.ReactNode;
  title: string;
  description: string;
  isPro?: boolean;
  onClick?: () => void;
};

const AdminMenuItem = ({ icon, title, description, isPro, onClick }: AdminMenuItemProps) => (
  <div 
    onClick={onClick}
    className="bg-white rounded-2xl p-5 flex items-center justify-between shadow-sm cursor-pointer hover:shadow-md active:scale-[0.99] transition-all"
  >
    <div className="flex items-center gap-4">
      {/* Icon Container */}
      <div className="text-blue-500 text-2xl">
        {icon}
      </div>
      
      {/* Text Content */}
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center gap-2">
          <span className="text-gray-900 font-bold text-[15px]">{title}</span>
          {/* Badge PRO */}
          {isPro && (
            <span className="bg-green-100 text-green-600 text-[10px] font-bold px-1.5 py-0.5 rounded">
              PRO
            </span>
          )}
        </div>
        <p className="text-gray-400 text-xs font-medium leading-tight">{description}</p>
      </div>
    </div>

    {/* Chevron Arrow */}
    <IoChevronForward className="text-gray-900 text-xl" />
  </div>
);

export default function MultiAdminPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#f2f3f5] font-sans pb-10">
      
      {/* --- Header Section --- */}
      <div className="relative flex items-center justify-center px-6 pt-8 pb-8">
        <button 
          onClick={() => router.back()} 
          className="absolute left-6 flex items-center gap-1 text-brand-dark font-bold text-sm active:opacity-60 transition-opacity"
        >
          <IoArrowBack size={18} />
          <span>Kembali</span>
        </button>
        <h1 className="text-2xl font-bold text-black tracking-tight">Multi Admin</h1>
      </div>

      {/* --- Menu List --- */}
      <div className="px-6 flex flex-col gap-4">
        
        {/* Item 1: Manajemen Tim */}
        <AdminMenuItem 
          icon={<IoGitNetworkOutline />} 
          title="Manajemen Tim" 
          description="Tambahkan tim ke akun anda."
          isPro={true} 
        />

        {/* Item 2: Manajemen Peran */}
        {/* Note: Icon orang dengan gear (custom), saya gunakan IoPersonOutline sebagai base yang paling mirip */}
        <AdminMenuItem 
          icon={
            <div className="relative">
                <IoPersonOutline />
                <IoSettingsOutline className="absolute -bottom-1 -right-1 bg-white rounded-full text-[12px]" />
            </div>
          } 
          title="Manajemen Peran" 
          // Teks deskripsi disamakan PERSIS dengan gambar (meskipun sepertinya typo di desain aslinya)
          description="Buat template pesan tindak lanjut."
          isPro={true} 
        />

      </div>
    </div>
  );
}