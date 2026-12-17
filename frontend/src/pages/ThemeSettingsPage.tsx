import React from 'react';
import { Sun, Moon, RotateCcw, Check, Palette, Layout, Table2, Type } from 'lucide-react';
import { useTheme, DEFAULT_THEME } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';

const PRIMARY_SWATCHES = [
  { name: 'Biru PT ABC (Default)', value: '#17345e' },
  { name: 'Royal Blue', value: '#1d4ed8' },
  { name: 'Emerald Corporate', value: '#0f766e' },
  { name: 'Indigo Modern', value: '#4338ca' },
  { name: 'Slate Graphite', value: '#334155' },
];

const SIDEBAR_SWATCHES = [
  { name: 'Navy Deep (Default)', value: '#102544' },
  { name: 'Midnight Slate', value: '#0f172a' },
  { name: 'Charcoal', value: '#18181b' },
  { name: 'Teal Dark', value: '#134e4a' },
  { name: 'Putih Bersih', value: '#ffffff' },
];

const ACCENT_SWATCHES = [
  { name: 'Hijau Sukses (Default)', value: '#059669' },
  { name: 'Biru Cerah', value: '#0284c7' },
  { name: 'Jingga Hangat', value: '#d97706' },
  { name: 'Violet', value: '#7c3aed' },
  { name: 'Rose', value: '#e11d48' },
];

export const ThemeSettingsPage: React.FC = () => {
  const { theme, updateTheme, resetTheme } = useTheme();
  const { showToast } = useToast();

  const applyAndSave = (partial: Partial<typeof DEFAULT_THEME>, label?: string) => {
    updateTheme(partial, true);
    if (label) showToast(`${label} diterapkan dan disimpan.`, 'success');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Kustomisasi Tampilan Aplikasi</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Setiap perubahan langsung terlihat tanpa memuat ulang aplikasi dan tersimpan ke akun Anda.
          </p>
        </div>
        <button
          onClick={() => {
            resetTheme();
            showToast('Tema dikembalikan ke pengaturan awal PT ABC.', 'info');
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Kembalikan Default
        </button>
      </div>

      {/* Mode Terang & Gelap */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2.5 mb-4">
          <Sun className="w-4 h-4 text-amber-500" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Mode Tampilan</h3>
        </div>
        <div className="grid grid-cols-2 gap-3 max-w-md">
          <button
            onClick={() => applyAndSave({ mode: 'light' }, 'Mode Terang')}
            className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
              theme.mode === 'light'
                ? 'border-primary ring-2 ring-[var(--color-primary)]/20 bg-blue-50/40 dark:bg-slate-800'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <Sun className="w-5 h-5 text-amber-500" />
            <div>
              <p className="text-xs font-bold">Mode Terang</p>
              <p className="text-[11px] text-slate-500">Latar putih &amp; abu muda</p>
            </div>
          </button>
          <button
            onClick={() => applyAndSave({ mode: 'dark' }, 'Mode Gelap')}
            className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
              theme.mode === 'dark'
                ? 'border-primary ring-2 ring-[var(--color-primary)]/20 bg-slate-800'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <Moon className="w-5 h-5 text-sky-400" />
            <div>
              <p className="text-xs font-bold">Mode Gelap</p>
              <p className="text-[11px] text-slate-500">Nyaman di pencahayaan redup</p>
            </div>
          </button>
        </div>
      </div>

      {/* Warna Utama, Sidebar, Aksen */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-6">
        <div className="flex items-center gap-2.5">
          <Palette className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Palet Warna Aplikasi</h3>
        </div>

        {/* Primary */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
            Warna Utama Aplikasi (Tombol &amp; Fokus)
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            {PRIMARY_SWATCHES.map((s) => (
              <button
                key={s.value}
                onClick={() => applyAndSave({ primaryColor: s.value }, `Warna utama ${s.name}`)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span style={{ backgroundColor: s.value }} className="w-4 h-4 rounded-full flex items-center justify-center text-white">
                  {theme.primaryColor === s.value && <Check className="w-3 h-3" />}
                </span>
                <span>{s.name}</span>
              </button>
            ))}
            <label className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
              <input
                type="color"
                value={theme.primaryColor}
                onChange={(e) => applyAndSave({ primaryColor: e.target.value })}
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
              />
              <span>Kustom</span>
            </label>
          </div>
        </div>

        {/* Sidebar */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
            Warna Sidebar Navigasi
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            {SIDEBAR_SWATCHES.map((s) => (
              <button
                key={s.value}
                onClick={() => applyAndSave({ sidebarColor: s.value }, `Warna sidebar ${s.name}`)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span
                  style={{ backgroundColor: s.value }}
                  className="w-4 h-4 rounded-full border border-slate-300 flex items-center justify-center"
                >
                  {theme.sidebarColor === s.value && (
                    <Check className={`w-3 h-3 ${s.value === '#ffffff' ? 'text-slate-900' : 'text-white'}`} />
                  )}
                </span>
                <span>{s.name}</span>
              </button>
            ))}
            <label className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
              <input
                type="color"
                value={theme.sidebarColor}
                onChange={(e) => applyAndSave({ sidebarColor: e.target.value })}
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
              />
              <span>Kustom</span>
            </label>
          </div>
        </div>

        {/* Accent */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
            Warna Aksen (Indikator Aktif &amp; Sorotan)
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            {ACCENT_SWATCHES.map((s) => (
              <button
                key={s.value}
                onClick={() => applyAndSave({ accentColor: s.value }, `Warna aksen ${s.name}`)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span style={{ backgroundColor: s.value }} className="w-4 h-4 rounded-full flex items-center justify-center text-white">
                  {theme.accentColor === s.value && <Check className="w-3 h-3" />}
                </span>
                <span>{s.name}</span>
              </button>
            ))}
            <label className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
              <input
                type="color"
                value={theme.accentColor}
                onChange={(e) => applyAndSave({ accentColor: e.target.value })}
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
              />
              <span>Kustom</span>
            </label>
          </div>
        </div>
      </div>

      {/* Ukuran Sidebar, Tabel, Teks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Layout className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold">Ukuran Sidebar</h3>
          </div>
          <div className="space-y-2">
            {[
              { id: 'compact', label: 'Ringkas (Ikon saja)' },
              { id: 'normal', label: 'Standar (256px)' },
              { id: 'wide', label: 'Lebar (288px)' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => applyAndSave({ sidebarSize: opt.id as any }, `Ukuran sidebar ${opt.label}`)}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium border ${
                  theme.sidebarSize === opt.id
                    ? 'border-primary bg-blue-50/50 dark:bg-slate-800 font-bold'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Table2 className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold">Tampilan Tabel</h3>
          </div>
          <div className="space-y-2">
            {[
              { id: 'compact', label: 'Padat (Compact)' },
              { id: 'normal', label: 'Normal' },
              { id: 'relaxed', label: 'Lega (Relaxed)' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => applyAndSave({ tableDensity: opt.id as any }, `Kerapatan tabel ${opt.label}`)}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium border ${
                  theme.tableDensity === opt.id
                    ? 'border-primary bg-blue-50/50 dark:bg-slate-800 font-bold'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <label className="flex items-center justify-between pt-2 text-xs font-medium cursor-pointer">
              <span>Baris selang-seling (Zebra)</span>
              <input
                type="checkbox"
                checked={theme.tableStriped}
                onChange={(e) => applyAndSave({ tableStriped: e.target.checked }, 'Preferensi baris tabel')}
                className="rounded"
              />
            </label>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Type className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold">Ukuran Teks</h3>
          </div>
          <div className="space-y-2">
            {[
              { id: 'sm', label: 'Kecil (13px)' },
              { id: 'base', label: 'Standar (14px)' },
              { id: 'lg', label: 'Besar (15.5px)' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => applyAndSave({ fontSize: opt.id as any }, `Ukuran teks ${opt.label}`)}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium border ${
                  theme.fontSize === opt.id
                    ? 'border-primary bg-blue-50/50 dark:bg-slate-800 font-bold'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
