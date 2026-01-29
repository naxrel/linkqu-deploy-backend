"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { IoCalendarOutline, IoEyeOutline, IoFingerPrintOutline, IoTrophyOutline } from "react-icons/io5";
import BottomNavigation from "../../components/BottomNavigation";

import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from "recharts";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export default function SummaryPage() {
  const { data: session } = useSession();
  const dateInputRef = useRef<HTMLInputElement>(null);

  // --- 1. STATE MANAGEMENT ---
  // FIX DATE: Gunakan local time (Laptop User), bukan UTC
  const today = new Date().toLocaleDateString('en-CA'); 
  const [selectedDate, setSelectedDate] = useState(today);

  const [chartData, setChartData] = useState<any[]>([]); 
  const [stats, setStats] = useState({ views: 0, clicks: 0 });
  const [topLinks, setTopLinks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // --- 2. FETCH DATA UTAMA (Initial Load) ---
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const storedSession = localStorage.getItem("user_session");
        let emailToFetch = "";
        if (storedSession) emailToFetch = JSON.parse(storedSession).email;
        else if (session?.user?.email) emailToFetch = session.user.email;

        if (emailToFetch) {
           // A. FETCH GRAFIK (History 30 Hari)
           // Grafik ini mengambil history, jadi akan muncul setelah data terkumpul
           const resChart = await fetch(`${API_BASE_URL}/api/stats/chart`, {
               method: "POST", 
               headers: { "Content-Type": "application/json" },
               body: JSON.stringify({ email: emailToFetch })
           });
           const rawChartData = await resChart.json();
           
           const formattedChart = Array.isArray(rawChartData) ? rawChartData.map((d: any) => ({
               day: new Date(d.date).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit' }),
               pengunjung: d.views,
               klik: d.clicks
           })) : [];
           setChartData(formattedChart);

           // B. FETCH TOP LINKS (Global)
           const resItems = await fetch(`${API_BASE_URL}/api/page-items`, {
               method: "POST", 
               headers: { "Content-Type": "application/json" },
               body: JSON.stringify({ email: emailToFetch })
           });
           const dataItems = await resItems.json();
           
           if (Array.isArray(dataItems)) {
               const sortedLinks = dataItems
                  .filter((item: any) => item.type === 'link' || item.type === 'video')
                  .sort((a: any, b: any) => (b.clickCount || 0) - (a.clickCount || 0))
                  .slice(0, 3);
               setTopLinks(sortedLinks);
           }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, [session]);

  // --- 3. FETCH DATA HARIAN (Saat ganti tanggal) ---
  useEffect(() => {
    const fetchDailyStats = async () => {
        const storedSession = localStorage.getItem("user_session");
        let emailToFetch = "";
        if (storedSession) emailToFetch = JSON.parse(storedSession).email;
        else if (session?.user?.email) emailToFetch = session.user.email;

        if (!emailToFetch) return;

        try {
            // Fetch angka spesifik tanggal yang dipilih
            const res = await fetch(`${API_BASE_URL}/api/stats/daily`, {
                method: "POST", 
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: emailToFetch, date: selectedDate })
            });
            const data = await res.json();
            
            setStats({ 
                views: data.views || 0, 
                clicks: data.clicks || 0 
            });
        } catch (e) {
            setStats({ views: 0, clicks: 0 });
        }
    };

    fetchDailyStats();
  }, [selectedDate, session]); 

  // Helper Functions
  const handleDateClick = () => dateInputRef.current?.showPicker();
  const formatDateDisplay = (dateString: string) => {
     if (!dateString) return "Pilih Tanggal";
     const date = new Date(dateString);
     return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] font-sans pb-28">
      
      {/* Header */}
      <div className="bg-white px-6 pt-8 pb-6 rounded-b-[30px] shadow-sm mb-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">Halo, Teman Linkqu!</h1>
        <p className="text-gray-500 text-sm mb-6">Statistik Anda pada:</p>

        <div className="relative">
          <button onClick={handleDateClick} className="w-full bg-[#f0f9ff] border border-blue-100 text-brand-dark flex items-center justify-between px-5 py-3.5 rounded-xl active:scale-[0.98] transition-all">
            <div className="flex items-center gap-3">
                <div className="bg-white p-2 rounded-lg text-[#435370] shadow-sm"><IoCalendarOutline size={18} /></div>
                <div className="flex flex-col items-start">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">TANGGAL</span>
                    <span className="font-bold text-sm text-gray-800">
                        {selectedDate === today ? "Hari Ini" : formatDateDisplay(selectedDate)}
                    </span>
                </div>
            </div>
            <span className="text-xs text-blue-500 font-bold">Ganti</span>
          </button>
          <input type="date" ref={dateInputRef} max={today} value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="absolute top-0 left-0 w-full h-full opacity-0 pointer-events-none" />
        </div>
      </div>

      {/* Angka Besar */}
      <div className="px-6 grid grid-cols-2 gap-4 mb-8">
         <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-1">
            <div className="w-10 h-10 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mb-1"><IoEyeOutline size={20} /></div>
            <h3 className="text-3xl font-extrabold text-gray-800">{stats.views}</h3>
            <p className="text-xs text-gray-400 font-medium">Pengunjung</p>
         </div>
         <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-1">
            <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-1"><IoFingerPrintOutline size={20} /></div>
            <h3 className="text-3xl font-extrabold text-gray-800">{stats.clicks}</h3>
            <p className="text-xs text-gray-400 font-medium">Klik Hari Ini</p>
         </div>
      </div>

      {/* Grafik */}
      <div className="px-6 mb-8">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-gray-800 text-sm">Grafik Keramaian</h3>
                <span className="text-[10px] bg-green-50 text-green-600 px-2 py-1 rounded-full font-bold">Riwayat</span>
            </div>
            <div className="h-[180px] w-full text-xs ml-[-10px]">
                {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData}>
                            <defs>
                                <linearGradient id="colorVisit" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#435370" stopOpacity={0.2}/>
                                    <stop offset="95%" stopColor="#435370" stopOpacity={0}/>
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 10}} dy={10} />
                            <YAxis axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 10}} />
                            <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }} labelStyle={{ color: '#9ca3af', marginBottom: '4px' }} />
                            <Area type="monotone" dataKey="pengunjung" stroke="#435370" strokeWidth={3} fillOpacity={1} fill="url(#colorVisit)" />
                        </AreaChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="h-full flex items-center justify-center text-gray-300 text-xs">
                        Belum ada data grafik (Mulai share link!)
                    </div>
                )}
            </div>
        </div>
      </div>

      {/* Top Links */}
      <div className="px-6">
         <h3 className="font-bold text-gray-800 text-sm mb-4 flex items-center gap-2">
            <IoTrophyOutline className="text-yellow-500" /> 
            Link Paling Laris <span className="text-[10px] font-normal text-gray-400 ml-1">(Total)</span>
         </h3>
         <div className="flex flex-col gap-3">
            {loading ? <div className="text-center text-gray-400 text-xs py-4">Memuat data...</div> : 
             topLinks.length === 0 ? (
                <div className="bg-white p-6 rounded-2xl border border-dashed border-gray-300 text-center text-gray-400 text-xs">
                    Belum ada link yang diklik.
                </div>
             ) : (
                topLinks.map((item, index) => (
                <div key={item.id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-3 overflow-hidden">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0 ${index === 0 ? 'bg-yellow-400' : index === 1 ? 'bg-gray-300' : 'bg-orange-300'}`}>#{index + 1}</div>
                        <div className="flex flex-col min-w-0">
                            <span className="text-gray-800 font-bold text-sm truncate pr-2">{item.title}</span>
                            <span className="text-[10px] text-gray-400 truncate">{item.type}</span>
                        </div>
                    </div>
                    <div className="text-right"><span className="block text-lg font-extrabold text-[#435370]">{item.clickCount}</span><span className="text-[9px] text-gray-400 font-medium">Klik</span></div>
                </div>
            )))}
         </div>
      </div>

      <BottomNavigation />
    </div>
  );
}