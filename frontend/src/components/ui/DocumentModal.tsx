import React from 'react';
import { Printer, X } from 'lucide-react';

interface DocumentModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const DocumentModal: React.FC<DocumentModalProps> = ({ open, title, onClose, children }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-3xl w-full max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 no-print">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:opacity-90"
            >
              <Printer className="w-3.5 h-3.5" /> Cetak Dokumen
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-6 overflow-y-auto bg-white text-slate-900">{children}</div>
      </div>
    </div>
  );
};

export const KopSurat: React.FC<{ nama?: string; alamat?: string; telp?: string }> = ({
  nama = 'KOPERASI SIMPAN PINJAM KARYAWAN',
  alamat = 'Jl. Contoh No. 123, Padang, Sumatera Barat',
  telp = '(0751) 000000',
}) => (
  <div className="border-b-2 border-slate-800 pb-3 mb-4 flex items-center gap-3">
    <div className="w-11 h-11 rounded-full bg-[#17345e] text-white flex items-center justify-center font-bold text-sm shrink-0">
      ABC
    </div>
    <div>
      <p className="text-lg font-extrabold tracking-tight text-slate-900 leading-none">PT ABC</p>
      <p className="text-xs font-bold text-[#17345e] uppercase mt-0.5">{nama}</p>
      <p className="text-[11px] text-slate-600 mt-0.5">
        {alamat} | Telp. {telp}
      </p>
    </div>
  </div>
);
