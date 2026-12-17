import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Wallet, Landmark, HandCoins, ArrowRight, FileCheck2, ShieldAlert, Sliders } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import { apiFetch } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { formatRupiah, formatShortDate, formatPeriode } from '../utils/format';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';
import { AsiSyncPanel } from '../components/ui/AsiSyncPanel';
import { LoadingBlock } from '../components/ui/EmptyState';

const PIE_COLORS = ['#60a5fa', '#17345e', '#059669'];

export const DashboardManajerPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    apiFetch('/dashboard/manajer')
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
            Panel Pengawasan &amp; Keputusan Manajer · PT ABC
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold mt-2 tracking-tight">
            Selamat datang, {user?.nama}
          </h2>
          <p className="text-xs text-blue-100/90 mt-1 max-w-2xl">
            Pantau saldo kas koperasi, putuskan rekomendasi pinjaman dari Pengurus, periksa serta setujui laporan operasional, dan kelola parameter ketentuan koperasi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            onClick={() => navigate('/pinjaman')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#17345e] text-xs font-bold shadow-sm hover:bg-blue-50"
          >
            <HandCoins className="w-3.5 h-3.5" /> Keputusan Pinjaman
          </button>
          <button
            onClick={() => navigate('/laporan')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 text-white text-xs font-bold shadow-sm hover:bg-emerald-600"
          >
            <FileCheck2 className="w-3.5 h-3.5" /> Periksa Laporan
          </button>
          <button
            onClick={() => navigate('/parameter')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 text-white border border-white/20 text-xs font-semibold hover:bg-white/25"
          >
            <Sliders className="w-3.5 h-3.5" /> Parameter
          </button>
        </div>
      </div>

      {/* KPI Utama Manajer */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Anggota"
          value={data.anggota.total}
          subtitle={`${data.anggota.aktif} aktif · ${data.anggota.terdaftar} terdaftar`}
          icon={Users}
          tone="primary"
        />
        <StatCard
          title="Total Saldo Simpanan"
          value={formatRupiah(data.simpanan.total)}
          subtitle="Pokok, wajib, dan sukarela"
          icon={Wallet}
          tone="emerald"
        />
        <StatCard
          title="Saldo Kas Koperasi"
          value={formatRupiah(data.saldo_kas)}
          subtitle="Saldo mutasi_kas terkini"
          icon={Landmark}
          tone="sky"
          onClick={() => navigate('/kas')}
        />
        <StatCard
          title="Total Pinjaman & Sisa"
          value={formatRupiah(data.pinjaman.total_pinjaman_aktif)}
          subtitle={`${data.pinjaman.jumlah_cair} cair · sisa ${formatRupiah(data.pinjaman.total_sisa_pinjaman)}`}
          icon={HandCoins}
          tone="amber"
          onClick={() => navigate('/pinjaman')}
        />
      </div>

      {/* Sinkronisasi Register R1-R7 */}
      <AsiSyncPanel stats={data.register_stats} />

      {/* Baris Tengah: Menunggu Keputusan, Ringkasan Angsuran, Ringkasan Potongan Gaji */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-amber-50/70 dark:bg-amber-950/20 rounded-2xl border border-amber-200 dark:border-amber-800/70 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                Menunggu Keputusan Anda
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 text-xs font-bold">
                {data.pinjaman.jumlah_menunggu}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Pengajuan pinjaman dengan rekomendasi Pengurus
            </p>

            <div className="mt-4 space-y-2.5">
              {data.pengajuan_menunggu.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">Seluruh pengajuan pinjaman telah diputuskan.</p>
              ) : (
                data.pengajuan_menunggu.slice(0, 3).map((p: any) => (
                  <div
                    key={p.id_pinjaman}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/70 dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{p.nama}</span>
                      <StatusBadge status={p.rekomendasi} />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      {formatRupiah(p.jumlah_ajuan)} · {p.jangka_bulan} bulan · Rasio {p.rasio_potongan}%
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <button
            onClick={() => navigate('/pinjaman')}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:opacity-90"
          >
            Buka Keputusan Pinjaman <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Ringkasan Pembayaran Angsuran */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Ringkasan Pembayaran Angsuran</h3>
          <p className="text-xs text-slate-500 mt-0.5">Akumulasi pembayaran masuk</p>
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Angsuran Masuk</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {formatRupiah(data.ringkasan_angsuran.total_terbayar)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Melalui Potong Gaji</span>
              <span className="font-semibold">{formatRupiah(data.ringkasan_angsuran.melalui_potong_gaji)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Pembayaran Langsung</span>
              <span className="font-semibold">{formatRupiah(data.ringkasan_angsuran.melalui_langsung)}</span>
            </div>
            <div className="flex justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Sisa Pinjaman Berjalan</span>
              <span className="font-bold text-amber-600">{formatRupiah(data.pinjaman.total_sisa_pinjaman)}</span>
            </div>
          </div>
        </div>

        {/* Ringkasan Potongan Gaji */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Ringkasan Potongan Gaji</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {data.ringkasan_potongan ? `Periode ${formatPeriode(data.ringkasan_potongan.periode)}` : 'Belum ada periode'}
          </p>
          {data.ringkasan_potongan ? (
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Simpanan Wajib</span>
                <span className="font-semibold">{formatRupiah(data.ringkasan_potongan.wajib)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Angsuran Pinjaman</span>
                <span className="font-semibold">{formatRupiah(data.ringkasan_potongan.angsuran)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="font-bold">Total Potongan</span>
                <span className="font-bold text-primary">{formatRupiah(data.ringkasan_potongan.total)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Status ({data.ringkasan_potongan.jumlah_anggota} anggota)</span>
                <StatusBadge status={data.ringkasan_potongan.status} />
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 mt-4">Belum ada data potongan gaji.</p>
          )}
        </div>
      </div>

      {/* Baris Bawah */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Komposisi Saldo Simpanan</h3>
          <p className="text-xs text-slate-500">Proporsi simpanan pokok, wajib, dan sukarela seluruh anggota</p>
          <div className="h-64 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.komposisi_simpanan}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                >
                  {data.komposisi_simpanan.map((_: any, index: number) => (
                    <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: any) => formatRupiah(val)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-primary" />
                  Laporan Terbaru untuk Diperiksa
                </h3>
                <p className="text-xs text-slate-500">Laporan operasional yang disiapkan Pengurus</p>
              </div>
              <button
                onClick={() => navigate('/laporan')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Buka Laporan <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {data.laporan_terbaru.map((l: any) => (
                <div
                  key={l.id_dokumen}
                  onClick={() => navigate('/laporan')}
                  className="cursor-pointer flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{l.jenis_dokumen}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {l.no_dokumen} · Periode {l.periode || formatShortDate(l.tanggal)}
                    </p>
                  </div>
                  <StatusBadge status={l.status_persetujuan} />
                </div>
              ))}
              {data.laporan_terbaru.length === 0 && (
                <p className="text-xs text-slate-500 py-4 text-center">Belum ada laporan untuk diperiksa.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
