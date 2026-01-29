"use client";

import { useRouter, usePathname } from "next/navigation";
import { 
  IoHome,
  IoLayers,
  IoPieChart,
  IoSettingsSharp
} from "react-icons/io5";

type NavItem = {
  id: string;
  icon: React.ComponentType<{ size: number }>;
  label: string;
  path: string;
};

const navItems: NavItem[] = [
  { id: "home", icon: IoHome, label: "Beranda", path: "/dashboard" },
  { id: "layers", icon: IoLayers, label: "Tampilan", path: "/mypage" },
  { id: "analytics", icon: IoPieChart, label: "Ringkasan", path: "/summary" },
  { id: "settings", icon: IoSettingsSharp, label: "Pengaturan", path: "/settings" },
];

export default function BottomNavigation() {
  const router = useRouter();
  const pathname = usePathname();

  const handleNavigation = (path: string) => {
    router.push(path);
  };

  return (
    <nav className="fixed bottom-0 w-full max-w-md bg-white border-t border-gray-100 px-8 py-3 flex items-center justify-between text-gray-400 z-50 left-1/2 -translate-x-1/2 shadow-[0_-5px_20px_rgba(0,0,0,0.02)]">
      {navItems.map((item) => {
        const Icon = item.icon;
        
        // Logic Active State:
        // Aktif jika pathname sama persis ATAU jika pathname diawali dengan item.path (kecuali dashboard biar gak tabrakan)
        const isActive = pathname === item.path || (item.path !== '/dashboard' && pathname.startsWith(item.path));

        return (
          <button
            key={item.id}
            onClick={() => handleNavigation(item.path)}
            className={`flex flex-col items-center gap-1.5 transition-all duration-200 ${
              isActive 
                ? "text-[#435370] scale-105 font-bold" 
                : "text-gray-400 hover:text-gray-600 hover:scale-105"
            }`}
            aria-label={item.label}
          >
            <Icon size={24} />
            <span className={`text-[10px] ${isActive ? "font-bold" : "font-medium"}`}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}