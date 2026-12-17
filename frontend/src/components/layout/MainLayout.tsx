import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Wallet,
  HandCoins,
  CalendarCheck,
  ReceiptText,
  ArrowUpRightFromSquare,
  UserCog,
  FileBarChart2,
  Sliders,
  Palette,
  LogOut,
  Bell,
  Menu,
  X,
  Calendar,
  Landmark,
  Database,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { apiFetch } from '../../services/api';

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  roles: ('PENGURUS' | 'MANAJER')[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/pengurus', label: 'Dashboard', icon: LayoutDashboard, roles: ['PENGURUS'] },
  { to: '/manajer', label: 'Dashboard', icon: LayoutDashboard, roles: ['MANAJER'] },
  { to: '/anggota', label: 'Data Anggota', icon: Users, roles: ['PENGURUS'] },
  { to: '/simpanan', label: 'Simpanan', icon: Wallet, roles: ['PENGURUS'] },
  { to: '/pinjaman', label: 'Pinjaman', icon: HandCoins, roles: ['PENGURUS'] },
  { to: '/pinjaman', label: 'Keputusan Pinjaman', icon: HandCoins, roles: ['MANAJER'] },
  { to: '/angsuran', label: 'Jadwal & Angsuran', icon: CalendarCheck, roles: ['PENGURUS'] },
  { to: '/potongan-gaji', label: 'Potongan Gaji', icon: ReceiptText, roles: ['PENGURUS'] },
  { to: '/penarikan', label: 'Penarikan Simpanan', icon: ArrowUpRightFromSquare, roles: ['PENGURUS'] },
  { to: '/perubahan-data', label: 'Perubahan Data', icon: UserCog, roles: ['PENGURUS'] },
  { to: '/kas', label: 'Mutasi Kas', icon: Landmark, roles: ['PENGURUS', 'MANAJER'] },
  { to: '/laporan', label: 'Laporan', icon: FileBarChart2, roles: ['PENGURUS', 'MANAJER'] },
  { to: '/parameter', label: 'Parameter Koperasi', icon: Sliders, roles: ['MANAJER'] },
  { to: '/pengaturan-tampilan', label: 'Pengaturan Tampilan', icon: Palette, roles: ['PENGURUS', 'MANAJER'] },
];

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/pengurus': { title: 'Dashboard Pengurus', subtitle: 'Beranda · Ringkasan operasional harian' },
  '/manajer': { title: 'Dashboard Manajer', subtitle: 'Beranda · Pengawasan dan keputusan' },
  '/anggota': { title: 'Data Anggota Koperasi', subtitle: 'Proses 01 · Pendaftaran dan kartu anggota' },
  '/simpanan': { title: 'Pengelolaan Simpanan', subtitle: 'Proses 02, 03, 06 · Pokok, Wajib, dan Sukarela' },
  '/pinjaman': { title: 'Pengelolaan Pinjaman', subtitle: 'Proses 04 · Pengajuan, analisis, keputusan, dan pencairan' },
  '/angsuran': { title: 'Jadwal & Pembayaran Angsuran', subtitle: 'Proses 05 · Jadwal otomatis dan pembayaran langsung' },
  '/potongan-gaji': { title: 'Potongan Gaji Bulanan', subtitle: 'Proses 05 & 06 · Penghubung P & Q Subsistem Penggajian' },
  '/penarikan': { title: 'Penarikan Simpanan', subtitle: 'Proses 07 · Validasi saldo dan pencairan penarikan' },
  '/perubahan-data': { title: 'Perubahan Data Anggota', subtitle: 'Proses 08 · Pembaruan identitas dan riwayat perubahan' },
  '/kas': { title: 'Kas Koperasi (Mutasi Kas)', subtitle: 'Pengelolaan kas terpusat seluruh transaksi keuangan' },
  '/laporan': { title: 'Laporan & Arsip Dokumen', subtitle: 'Proses 09 · 23 dokumen keluaran, ekspor PDF/Excel, dan persetujuan' },
  '/parameter': { title: 'Parameter Koperasi', subtitle: 'Ketentuan koperasi (Khusus Manajer)' },
  '/pengaturan-tampilan': { title: 'Pengaturan Tampilan', subtitle: 'Kustomisasi warna, mode gelap/terang, sidebar, dan tabel' },
};

function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 165;
}

export const MainLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifCount, setNotifCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifItems, setNotifItems] = useState<{ label: string; to: string }[]>([]);
  const [storageInfo, setStorageInfo] = useState<{ mode: string; pending_sync?: boolean } | null>(null);
  const [syncing, setSyncing] = useState(false);

  const items = NAV_ITEMS.filter((i) => user && i.roles.includes(user.peran));
  const currentMeta = PAGE_TITLES[location.pathname] || {
    title: 'Sistem Informasi Koperasi',
    subtitle: 'PT ABC · Subsistem Koperasi Simpan Pinjam',
  };

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    apiFetch<any>('/health')
      .then((h) => {
        if (h.storage) setStorageInfo(h.storage);
      })
      .catch(() => {});
  }, [location.pathname]);

  const handleSyncStorage = async () => {
    setSyncing(true);
    try {
      const res = await apiFetch<any>('/storage/sync', { method: 'POST' });
      if (res.storage) setStorageInfo(res.storage);
      if (res.synced) {
        showToast('Terhubung ke MySQL dan data lokal berhasil disinkronkan.', 'success');
      } else {
        showToast('MySQL belum aktif. Data tetap tersimpan aman di disk lokal.', 'info');
      }
    } catch {
      showToast('Gagal memeriksa koneksi MySQL.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    if (user.peran === 'MANAJER') {
      apiFetch<any>('/dashboard/manajer')
        .then((d) => {
          const list: { label: string; to: string }[] = [];
          if (d.pinjaman?.jumlah_menunggu > 0) {
            list.push({ label: `${d.pinjaman.jumlah_menunggu} pengajuan pinjaman menunggu keputusan`, to: '/pinjaman' });
          }
          const pendingLap = (d.laporan_terbaru || []).filter((l: any) => l.status_persetujuan === 'MENUNGGU').length;
          if (pendingLap > 0) {
            list.push({ label: `${pendingLap} laporan operasional menunggu pemeriksaan`, to: '/laporan' });
          }
          setNotifItems(list);
          setNotifCount(list.length);
        })
        .catch(() => {});
    } else {
      apiFetch<any>('/dashboard/pengurus')
        .then((d) => {
          const list: { label: string; to: string }[] = [];
          if (d.anggota?.terdaftar > 0) {
            list.push({ label: `${d.anggota.terdaftar} anggota TERDAFTAR belum bayar simpanan pokok`, to: '/simpanan' });
          }
          if (d.pinjaman?.menunggu_keputusan > 0) {
            list.push({ label: `${d.pinjaman.menunggu_keputusan} pengajuan menunggu keputusan Manajer`, to: '/pinjaman' });
          }
          setNotifItems(list);
          setNotifCount(list.length);
        })
        .catch(() => {});
    }
  }, [user, location.pathname]);

  const sidebarLight = isLightColor(theme.sidebarColor);
  const sidebarWidth =
    theme.sidebarSize === 'compact' ? 'lg:w-20' : theme.sidebarSize === 'wide' ? 'lg:w-72' : 'lg:w-64';
  const compactLabels = theme.sidebarSize === 'compact';

  const initials = (user?.nama || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        style={{ backgroundColor: theme.sidebarColor }}
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen ${sidebarWidth} w-64 shrink-0 flex flex-col transition-all duration-200 border-r ${
          sidebarLight ? 'border-slate-200 text-slate-800' : 'border-white/10 text-white'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand */}
        <div className={`px-4 py-4 flex items-center justify-between border-b ${sidebarLight ? 'border-slate-200' : 'border-white/10'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{ backgroundColor: sidebarLight ? theme.primaryColor : '#ffffff', color: sidebarLight ? '#ffffff' : theme.primaryColor }}
              className="w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0 shadow-sm"
            >
              ABC
            </div>
            {!compactLabels && (
              <div className="min-w-0">
                <p className="text-xs font-bold leading-tight truncate">Koperasi Simpan Pinjam</p>
                <p className={`text-[11px] truncate ${sidebarLight ? 'text-slate-500' : 'text-slate-300'}`}>
                  Karyawan PT ABC · Padang
                </p>
              </div>
            )}
          </div>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden p-1 opacity-70 hover:opacity-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {!compactLabels && (
            <p className={`px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider ${sidebarLight ? 'text-slate-400' : 'text-slate-400'}`}>
              Menu {user?.peran === 'MANAJER' ? 'Manajer' : 'Pengurus'}
            </p>
          )}
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to + item.label}
                to={item.to}
                title={item.label}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? sidebarLight
                        ? 'bg-slate-900/10 text-slate-950 font-semibold shadow-sm'
                        : 'bg-white/15 text-white font-semibold shadow-sm'
                      : sidebarLight
                        ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  } ${compactLabels ? 'justify-center' : ''}`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      style={isActive ? { color: theme.accentColor } : undefined}
                      className="shrink-0"
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    {!compactLabels && <span className="truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* User Footer */}
        <div className={`p-3 border-t ${sidebarLight ? 'border-slate-200' : 'border-white/10'}`}>
          <div className={`flex items-center gap-2.5 p-2 rounded-xl ${sidebarLight ? 'bg-slate-100' : 'bg-white/5'} ${compactLabels ? 'justify-center' : ''}`}>
            <div
              style={{ backgroundColor: theme.primaryColor }}
              className="w-8 h-8 rounded-full text-white flex items-center justify-center text-xs font-bold shrink-0"
            >
              {initials}
            </div>
            {!compactLabels && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate">{user?.nama}</p>
                <p className={`text-[11px] truncate ${sidebarLight ? 'text-slate-500' : 'text-slate-300'}`}>
                  {user?.peran === 'MANAJER' ? 'Manajer Koperasi' : 'Pengurus Koperasi'}
                </p>
              </div>
            )}
            <button
              onClick={handleLogout}
              title="Keluar"
              className={`p-1.5 rounded-lg transition-colors ${
                sidebarLight ? 'text-slate-500 hover:text-rose-600 hover:bg-rose-50' : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">{currentMeta.title}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate hidden sm:block">{currentMeta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {storageInfo && (
              <button
                type="button"
                onClick={handleSyncStorage}
                disabled={syncing}
                title="Klik untuk memeriksa & menyinkronkan MySQL dengan penyimpanan disk lokal"
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors ${
                  storageInfo.mode === 'mysql'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                }`}
              >
                {syncing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Database className="w-3.5 h-3.5" />
                )}
                <span>
                  {storageInfo.mode === 'mysql' ? 'MySQL + Disk Lokal' : 'Disk Lokal (Offline MySQL)'}
                </span>
              </button>
            )}

            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>{todayFormatted}</span>
            </div>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <Bell className="w-4 h-4" />
                {notifCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {notifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-3 z-50">
                  <p className="text-xs font-bold text-slate-900 dark:text-white px-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    Notifikasi Operasional
                  </p>
                  {notifItems.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">Tidak ada tindakan tertunda.</p>
                  ) : (
                    <div className="mt-1 space-y-1">
                      {notifItems.map((n, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(n.to);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {n.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={() => navigate('/pengaturan-tampilan')}
              title="Pengaturan Tampilan"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <Palette className="w-4 h-4" />
            </button>

            <div
              style={{ backgroundColor: theme.primaryColor }}
              className="hidden sm:flex w-8 h-8 rounded-full text-white items-center justify-center text-xs font-bold"
              title={`${user?.nama} (${user?.peran})`}
            >
              {initials}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 pb-20 lg:pb-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
