"use client";

import { useRouter } from "next/navigation";
import { 
  IoArrowBack, 
  IoChevronForward, 
  IoPaperPlaneOutline, 
  IoChatbubbleEllipsesOutline, 
  IoImageOutline, 
  IoShieldCheckmarkOutline 
} from "react-icons/io5";

// --- Reusable Menu Item Component ---
type StoreMenuItemProps = {
  icon: React.ReactNode;
  title: string;
  description: string;
  isPro?: boolean; // Prop opsional untuk badge PRO
  onClick?: () => void;
};

const StoreMenuItem = ({ icon, title, description, isPro, onClick }: StoreMenuItemProps) => (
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
          {/* Badge PRO Render Conditional */}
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

export default function StoreManagementPage() {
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
        <h1 className="text-2xl font-bold text-black tracking-tight">Manajemen Toko</h1>
      </div>

      {/* --- Menu List --- */}
      <div className="px-6 flex flex-col gap-4">
        
        {/* Item 1: Metode Pembayaran */}
        <StoreMenuItem 
          icon={<IoPaperPlaneOutline />} 
          title="Metode Pembayaran" 
          description="Durasi pembayaran, Pengaturan biaya, dll." 
        />

        {/* Item 2: Pesan Tindak Lanjut (PRO) */}
        <StoreMenuItem 
          icon={<IoChatbubbleEllipsesOutline />} 
          title="Pesan Tindak Lanjut" 
          description="Buat template pesan tindak lanjut."
          isPro={true} 
        />

        {/* Item 3: Markah Tirta (PRO) */}
        <StoreMenuItem 
          icon={<IoImageOutline />} 
          title="Markah Tirta (Watermark)" 
          description="Buat watermark pada file PDF dengan data dinamis."
          isPro={true} 
        />

        {/* Item 4: Hak Cipta */}
        <StoreMenuItem 
          icon={<IoShieldCheckmarkOutline />} 
          title="Hak Cipta" 
          description="Lindungi produkmu dari plagiarisme." 
        />

      </div>
    </div>
  );
}