import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Wallet,
  HandCoins,
  CalendarClock,
  ArrowRight,
  Landmark,
  ReceiptText,
  TrendingUp,
  UserPlus,
  PlusCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { apiFetch } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { formatRupiah, formatShortDate, formatPeriode } from '../utils/format';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';
import { AsiSyncPanel } from '../components/ui/AsiSyncPanel';
import { LoadingBlock } from '../components/ui/EmptyState';

export const DashboardPengurusPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    apiFetch('/dashboard/pengurus')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingBlock />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Executive Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#102544] via-[#17345e] to-[#234b85] text-white p-5 sm:p-6 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/15 text-blue-100 border border-white/15">
            Panel Operasional Pengurus · ASI Baru (To-Be)
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold mt-2 tracking-tight">
            Selamat bertugas, {user?.nama}
          </h2>
          <p className="text-xs text-blue-100/90 mt-1 max-w-2xl">
            Kelola pendaftaran anggota, simpanan, pengajuan pinjaman, angsuran, potongan gaji P/Q, serta penarikan dengan pencatatan terpusat pada Register R1–R7 dan kas koperasi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            onClick={() => navigate('/anggota')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#17345e] text-xs font-bold shadow-sm hover:bg-blue-50"
          >
            <UserPlus className="w-3.5 h-3.5" /> Anggota Baru
          </button>
          <button
            onClick={() => navigate('/simpanan')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 text-white text-xs font-bold shadow-sm hover:bg-emerald-600"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Input Simpanan
          </button>
          <button
            onClick={() => navigate('/pinjaman')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 text-white border border-white/20 text-xs font-semibold hover:bg-white/25"
          >
            <HandCoins className="w-3.5 h-3.5" /> Ajukan Pinjaman
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Anggota"
          value={data.anggota.total}
          subtitle={`Aktif ${data.anggota.aktif} · Terdaftar ${data.anggota.terdaftar} · Nonaktif ${data.anggota.nonaktif}`}
          icon={Users}
          tone="primary"
          onClick={() => navigate('/anggota')}
        />
        <StatCard
          title="Total Saldo Simpanan"
          value={formatRupiah(data.simpanan.total)}
          subtitle={`Pokok ${formatRupiah(data.simpanan.pokok)}`}
          icon={Wallet}
          tone="emerald"
          onClick={() => navigate('/simpanan')}
        />
        <StatCard
          title="Pinjaman Aktif"
          value={`${data.pinjaman.aktif} Pinjaman`}
          subtitle={`${data.pinjaman.menunggu_keputusan} menunggu keputusan Manajer`}
          icon={HandCoins}
          tone="amber"
          onClick={() => navigate('/pinjaman')}
        />
        <StatCard
          title="Angsuran Berjalan"
          value={`${data.angsuran_berjalan.jumlah_jadwal_belum} Jadwal`}
          subtitle={`Sisa tagihan ${formatRupiah(data.angsuran_berjalan.nominal_berjalan)}`}
          icon={CalendarClock}
          tone="sky"
          onClick={() => navigate('/angsuran')}
        />
      </div>

      {/* Breakdown Simpanan Pokok, Wajib, Sukarela + Kas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Simpanan Pokok (R2)</p>
          <p className="text-lg font-extrabold mt-1 text-slate-900 dark:text-white tabular-nums">{formatRupiah(data.simpanan.pokok)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Syarat aktivasi anggota</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Simpanan Wajib (R5)</p>
          <p className="text-lg font-extrabold mt-1 text-slate-900 dark:text-white tabular-nums">{formatRupiah(data.simpanan.wajib)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Potongan rutin bulanan</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Simpanan Sukarela (R3)</p>
          <p className="text-lg font-extrabold mt-1 text-slate-900 dark:text-white tabular-nums">{formatRupiah(data.simpanan.sukarela)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Dapat ditarik sesuai saldo</p>
        </div>
        <div
          onClick={() => navigate('/kas')}
          className="cursor-pointer bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm hover:border-emerald-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-medium">Saldo Kas Koperasi</p>
            <Landmark className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-lg font-extrabold mt-1 text-emerald-700 dark:text-emerald-400 tabular-nums">{formatRupiah(data.saldo_kas)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Terpusat pada mutasi_kas</p>
        </div>
      </div>

      {/* Sinkronisasi ASI Lama -> ASI Baru (R1-R7) */}
      <AsiSyncPanel stats={data.register_stats} />

      {/* Chart + Pekerjaan Operasional */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                Grafik Perkembangan Simpanan, Pinjaman &amp; Angsuran
              </h3>
              <p className="text-xs text-slate-500">Data 6 bulan terakhir dari transaksi basis data</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.grafik_perkembangan} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="bulan" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}rb`} />
                <Tooltip formatter={(val: any) => formatRupiah(val)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="simpanan" name="Simpanan Masuk" fill="#17345e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="pinjaman" name="Pencairan Pinjaman" fill="#d97706" radius={[6, 6, 0, 0]} />
                <Bar dataKey="angsuran" name="Angsuran Masuk" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <ReceiptText className="w-4 h-4 text-primary" />
                Potongan Gaji Terbaru
              </h3>
              <button onClick={() => navigate('/potongan-gaji')} className="text-xs font-semibold text-primary hover:underline">
                Kelola
              </button>
            </div>
            {data.potongan_terbaru ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Periode</span>
                  <span className="font-semibold">{formatPeriode(data.potongan_terbaru.periode)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Simpanan Wajib</span>
                  <span className="font-semibold">{formatRupiah(data.potongan_terbaru.total_wajib)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Angsuran Pinjaman</span>
                  <span className="font-semibold">{formatRupiah(data.potongan_terbaru.total_angsuran)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="font-bold">Total Potongan</span>
                  <span className="font-bold text-primary">{formatRupiah(data.potongan_terbaru.total_potongan)}</span>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className="text-slate-500">Status</span>
                  <StatusBadge status={data.potongan_terbaru.status} />
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Belum ada data potongan gaji.</p>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold">Angsuran Jatuh Tempo Terdekat</h3>
              <button onClick={() => navigate('/angsuran')} className="text-xs font-semibold text-primary hover:underline">
                Lihat
              </button>
            </div>
            <div className="space-y-2.5">
              {(data.jatuh_tempo || []).slice(0, 3).map((j: any) => (
                <div key={j.id_jadwal} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div>
                    <p className="font-semibold">{j.nama}</p>
                    <p className="text-[11px] text-slate-500">
                      Ke-{j.angsuran_ke} · {formatShortDate(j.jatuh_tempo)}
                    </p>
                  </div>
                  <span className="font-bold">{formatRupiah(j.total_tagihan)}</span>
                </div>
              ))}
              {(data.jatuh_tempo || []).length === 0 && (
                <p className="text-xs text-slate-500">Tidak ada jadwal angsuran tertunda.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pengajuan Pinjaman Terbaru & Aktivitas Transaksi Terbaru */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold">Pengajuan Pinjaman Terbaru</h3>
              <p className="text-xs text-slate-500">Pemantauan status pengajuan dan rekomendasi</p>
            </div>
            <button
              onClick={() => navigate('/pinjaman')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Semua <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2.5">
            {data.pengajuan_terbaru.map((p: any) => (
              <div
                key={p.id_pinjaman}
                onClick={() => navigate('/pinjaman')}
                className="cursor-pointer flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{p.nama}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {formatRupiah(p.jumlah_ajuan)} · {p.jangka_bulan} bln · {formatShortDate(p.tgl_ajuan)}
                  </p>
                </div>
                <StatusBadge status={p.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold">Aktivitas Transaksi Terbaru</h3>
              <p className="text-xs text-slate-500">Ringkasan mutasi simpanan, penarikan, pinjaman &amp; perubahan data</p>
            </div>
          </div>
          <div className="space-y-2.5">
            {data.aktivitas_terbaru.map((a: any, idx: number) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{a.judul}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {formatShortDate(a.tanggal)} · {a.referensi}
                  </p>
                </div>
                <span
                  className={`text-xs font-bold shrink-0 ${
                    a.tanda === '+' ? 'text-emerald-600' : a.tanda === '-' ? 'text-rose-600' : 'text-slate-600'
                  }`}
                >
                  {a.nominal > 0 ? `${a.tanda} ${formatRupiah(a.nominal)}` : 'Data Diubah'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
