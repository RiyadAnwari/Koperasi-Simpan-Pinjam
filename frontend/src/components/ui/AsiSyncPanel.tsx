import React from 'react';
import { Database, CheckCircle2, ArrowRightLeft, ShieldCheck } from 'lucide-react';
import { formatPeriode } from '../../utils/format';

interface RegisterStats {
  r1_anggota: number;
  r2_pokok: number;
  r3_sukarela: number;
  r4_pinjaman: number;
  r5_wajib_angsuran: number;
  r6_penarikan: number;
  r7_perubahan: number;
  dokumen_terverifikasi: number;
  dokumen_keluaran: number;
  mutasi_kas: number;
  periode_cek_wajib: string;
  anggota_aktif: number;
  wajib_tercatat_bulan_ini: number;
}

export const AsiSyncPanel: React.FC<{ stats?: RegisterStats }> = ({ stats }) => {
  if (!stats) return null;

  const registers = [
    { code: 'R1', name: 'Register Anggota', table: 'anggota', count: stats.r1_anggota, desc: 'Single source identitas anggota (8 digit)' },
    { code: 'R2', name: 'Simpanan Pokok', table: 'transaksi_simpanan', count: stats.r2_pokok, desc: 'Aktivasi TERDAFTAR → AKTIF' },
    { code: 'R3', name: 'Simpanan Sukarela', table: 'transaksi_simpanan', count: stats.r3_sukarela, desc: 'Setoran & saldo sukarela terpusat' },
    { code: 'R4', name: 'Register Pinjaman', table: 'pinjaman & jadwal', count: stats.r4_pinjaman, desc: 'Alur berjenjang + jadwal otomatis' },
    { code: 'R5', name: 'Wajib & Angsuran', table: 'potongan_gaji', count: stats.r5_wajib_angsuran, desc: 'Integrasi Penggajian P & Q' },
    { code: 'R6', name: 'Register Penarikan', table: 'penarikan', count: stats.r6_penarikan, desc: 'Validasi saldo & kas non-negatif' },
    { code: 'R7', name: 'Perubahan Data', table: 'riwayat_perubahan', count: stats.r7_perubahan, desc: 'Rekam nilai lama & nilai baru' },
  ];

  const wajibLengkap = stats.anggota_aktif > 0 && stats.wajib_tercatat_bulan_ini >= stats.anggota_aktif;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-primary" />
            Sinkronisasi ASI Lama → ASI Baru (Register Terpusat R1–R7)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pemetaan langsung proses To-Be (01–09) ke 13 tabel basis data sesuai Bagian D.4 Laporan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" /> {stats.dokumen_terverifikasi} Dokumen Terverifikasi
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800 font-semibold">
            <Database className="w-3.5 h-3.5" /> {stats.mutasi_kas} Mutasi Kas · {stats.dokumen_keluaran} Arsip
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {registers.map((r) => (
          <div
            key={r.code}
            className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="px-1.5 py-0.5 rounded-md bg-primary text-white text-[10px] font-bold">{r.code}</span>
                <span className="text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">{r.count}</span>
              </div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-2 leading-tight">{r.name}</p>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 leading-snug">{r.desc}</p>
          </div>
        ))}
      </div>

      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs ${
          wajibLengkap
            ? 'bg-emerald-50/60 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
            : 'bg-amber-50/70 border-amber-200 text-amber-900 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-200'
        }`}
      >
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            <strong>Kontrol Simpanan Wajib ({formatPeriode(stats.periode_cek_wajib)}):</strong>{' '}
            {stats.wajib_tercatat_bulan_ini} dari {stats.anggota_aktif} anggota aktif sudah tercatat simpanan wajibnya pada periode ini.
          </span>
        </div>
        <span className="font-bold whitespace-nowrap">
          {wajibLengkap ? 'TERKONTROL PENUH' : 'SIAP DIPROSES VIA POTONGAN GAJI'}
        </span>
      </div>
    </div>
  );
};
