
"use client";

export const dynamic = "force-dynamic";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { 
  IoArrowBack, 
  IoAdd, 
  IoLink, 
  IoImage, 
  IoText, 
  IoVideocam, 
  IoReorderTwo,
  IoChevronForward
} from "react-icons/io5";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
const MAX_ITEMS = 4; // Batas Maksimal Item

type PageItem = {
  id: number;
  userId: number;
  type: "link" | "image" | "video" | "text"; 
  title: string;
  url?: { String: string, Valid: boolean }; 
  thumbnailUrl?: { String: string, Valid: boolean };
  sortOrder: number;
};

export default function ManagePages() {
  const router = useRouter();
  const [items, setItems] = useState<PageItem[]>([]);
  const [isBrowser, setIsBrowser] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Helper: Ambil Email
  const getEmail = () => {
    const sess = localStorage.getItem("user_session");
    return sess ? JSON.parse(sess).email : "";
  };

  // 1. Fetch Items dari Database
  useEffect(() => {
    setIsBrowser(true);
    const fetchItems = async () => {
        const email = getEmail();
        if (!email) return;

        try {
            const res = await fetch(`${API_BASE_URL}/api/page-items`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });
            const data = await res.json();
            // Sort client-side jaga-jaga, walau DB sudah sort
            const sorted = (Array.isArray(data) ? data : []).sort((a: PageItem, b: PageItem) => a.sortOrder - b.sortOrder);
            setItems(sorted);
        } catch (err) {
            console.error("Gagal fetch items:", err);
        } finally {
            setIsLoading(false);
        }
    };
    fetchItems();
  }, []);

  // 2. Handle Reorder (Drag Logic)
  const handleOnDragEnd = async (result: DropResult) => {
    if (!result.destination) return;

    // A. Update UI Optimistic (Langsung geser biar smooth)
    const newItems = Array.from(items);
    const [reorderedItem] = newItems.splice(result.source.index, 1);
    newItems.splice(result.destination.index, 0, reorderedItem);
    setItems(newItems);

    // B. Kirim Urutan Baru ke Backend (Background Process)
    const email = getEmail();
    const orderedIds = newItems.map(item => item.id); // Array ID [2, 5, 1, 3]
    
    try {
        await fetch(`${API_BASE_URL}/api/page-items/reorder`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, items: orderedIds }),
        });
        console.log("Urutan tersimpan di DB!");
    } catch (err) {
        console.error("Gagal simpan urutan:", err);
    }
  };

  // 3. Helper Icon Render
  const renderIcon = (item: PageItem) => {
    if (item.type === 'image' && item.thumbnailUrl?.Valid) {
        return <img src={item.thumbnailUrl.String} className="w-full h-full object-cover" alt="" />;
    }
    switch (item.type) {
        case 'link': return <IoLink className="text-green-500" />;
        case 'image': return <IoImage className="text-purple-500" />;
        case 'video': return <IoVideocam className="text-red-500" />;
        case 'text': return <IoText className="text-gray-500" />;
        default: return <IoLink />;
    }
  };

  // Logic: Bisa tambah jika item < 4
  const canAddMore = items.length < MAX_ITEMS;

  return (
    <div className="min-h-screen bg-[#f2f3f5] font-sans pb-32">
      
      {/* --- Header --- */}
      <div className="relative px-6 pt-8 pb-6">
        <button 
          onClick={() => router.push('/mypage')} 
          className="flex items-center gap-1 text-[#435370] font-semibold text-sm active:opacity-60 transition-opacity w-fit mb-4"
        >
          <IoArrowBack size={20} />
          <span>Kembali</span>
        </button>
        <h1 className="text-2xl font-bold text-black tracking-tight">Atur Halaman</h1>
      </div>

      {/* --- Add New Button (Disabled if Limit Reached) --- */}
      <div className="px-6 mb-6">
        {isLoading ? (
            <div className="h-12 bg-gray-200 rounded-xl animate-pulse"></div>
        ) : canAddMore ? (
          <button 
            onClick={() => router.push('/mypage/add')}
            className="w-full flex items-center justify-center gap-2 bg-[#409eff] text-white px-6 py-3.5 rounded-xl font-semibold text-sm shadow-lg shadow-[#409eff]/20 active:scale-[0.98] transition-transform"
          >
            <IoAdd size={22} strokeWidth={2} />
            Tambah Bagian Baru
          </button>
        ) : (
          <div className="w-full bg-gray-100 border-2 border-dashed border-gray-300 rounded-xl px-6 py-3.5 flex flex-col items-center gap-1">
            <p className="text-gray-500 text-sm font-semibold">
              Maksimal {MAX_ITEMS} bagian tercapai
            </p>
            <p className="text-gray-400 text-xs">
              Hapus salah satu untuk menambah baru
            </p>
          </div>
        )}
      </div>

      {/* --- Draggable List --- */}
      <div className="px-6">
        {isBrowser && (
          <DragDropContext onDragEnd={handleOnDragEnd}>
            <Droppable droppableId="pages-list">
              {(provided) => (
                <div 
                  {...provided.droppableProps} 
                  ref={provided.innerRef}
                  className="flex flex-col gap-3"
                >
                  {items.map((item, index) => (
                    <Draggable key={item.id} draggableId={item.id.toString()} index={index}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          // Navigasi ke Edit Page saat diklik body card-nya
                          onClick={() => router.push(`/mypage/editor/${item.type}?id=${item.id}`)}
                          className={`
                            bg-white rounded-xl p-3 flex items-center gap-3 shadow-sm border border-gray-100 transition-all select-none cursor-pointer active:scale-[0.99]
                            ${snapshot.isDragging ? "shadow-2xl scale-[1.03] ring-2 ring-[#435370]/40 z-50" : ""}
                          `}
                        >
                          {/* Drag Handle (Hanya area ini yang bisa buat nge-drag) */}
                          <div 
                            {...provided.dragHandleProps}
                            className="text-gray-300 cursor-grab active:cursor-grabbing p-2 hover:text-gray-500"
                            onClick={(e) => e.stopPropagation()} // Supaya klik handle ga trigger edit
                          >
                             <IoReorderTwo size={24} />
                          </div>

                          {/* Icon / Thumbnail */}
                          <div className="h-10 w-10 bg-gray-50 rounded-lg flex items-center justify-center text-xl flex-shrink-0 border border-gray-100 overflow-hidden">
                             {renderIcon(item)}
                          </div>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                             <p className="font-bold text-gray-800 text-sm truncate">{item.title}</p>
                             <p className="text-[10px] text-gray-400 uppercase tracking-wide font-bold">{item.type}</p>
                          </div>

                          {/* Chevron (Indikator Edit) */}
                          <div className="text-gray-300">
                             <IoChevronForward size={18} />
                          </div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        )}
      </div>

      {/* --- Footer Preview --- */}
      <div className="fixed bottom-6 left-0 right-0 px-6 flex justify-center z-40">
        <button 
            onClick={() => router.push('/mypage')}
            className="bg-[#435370] text-white font-semibold text-sm px-8 py-3.5 rounded-full shadow-xl shadow-[#435370]/30 active:scale-95 transition-transform backdrop-blur-md"
        >
          Lihat Preview
        </button>
      </div>

    </div>
  );
}