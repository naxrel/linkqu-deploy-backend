"use client";

type DeleteModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export default function DeleteModal({ isOpen, onClose, onConfirm }: DeleteModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/40 backdrop-blur-[2px] transition-opacity">
      {/* Modal Container */}
      <div className="bg-white rounded-3xl p-8 w-[85%] max-w-sm text-center shadow-2xl scale-100 transition-transform border border-blue-100">
        
        {/* Title */}
        <h3 className="text-black font-bold text-[16px] mb-8 leading-snug">
          Apakah Anda Yakin ingin Menghapus ?
        </h3>

        {/* Action Buttons */}
        <div className="flex justify-center gap-6">
          <button 
            onClick={onConfirm}
            className="bg-red-600 text-white font-bold py-2 px-8 rounded-lg shadow-md active:scale-95 transition-transform hover:bg-red-700"
          >
            Ya
          </button>
          
          <button 
            onClick={onClose}
            className="bg-[#00c950] text-white font-bold py-2 px-6 rounded-lg shadow-md active:scale-95 transition-transform hover:bg-[#00b347]"
          >
            Tidak
          </button>
        </div>

      </div>
    </div>
  );
}