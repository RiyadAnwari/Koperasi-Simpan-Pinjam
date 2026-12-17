import React, { useEffect, useState, useCallback } from 'react';
import {
  FileBarChart2,
  Printer,
  FileSpreadsheet,
  FileDown,
  Archive,
  CheckCircle2,
  XCircle,
  Send,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { apiFetch } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatRupiah, formatShortDate } from '../utils/format';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { KopSurat } from '../components/ui/DocumentModal';
import { LoadingBlock, EmptyState } from '../components/ui/EmptyState';

const REPORT_CATEGORIES = [
  { id: 'saldo_koperasi', label: 'Laporan Saldo Koperasi (Output 18)', group: 'Saldo Koperasi' },
  { id: 'saldo_anggota', label: 'Laporan Saldo Setiap Anggota (Output 17)', group: 'Saldo Koperasi' },
  { id: 'riwayat_transaksi_anggota', label: 'Laporan Riwayat Transaksi Anggota (Output 23)', group: 'Riwayat Anggota', needsMember: true },
  { id: 'pendaftaran', label: 'Laporan Pendaftaran Anggota Baru (Output 2)', group: 'Anggota' },
  { id: 'simpanan_pokok', label: 'Laporan Simpanan Pokok (Output 4)', group: 'Simpanan' },
  { id: 'simpanan_wajib', label: 'Laporan Simpanan Wajib (Output 15)', group: 'Simpanan' },
  { id: 'simpanan_sukarela', label: 'Laporan Simpanan Sukarela (Output 6)', group: 'Simpanan' },
  { id: 'pinjaman', label: 'Laporan Pengajuan Pinjaman (Output 10)', group: 'Pinjaman' },
  { id: 'keputusan_pencairan', label: 'Laporan Keputusan & Pencairan Pinjaman (Output 10)', group: 'Pinjaman' },
  { id: 'angsuran', label: 'Laporan Pembayaran Angsuran (Output 13)', group: 'Angsuran' },
  { id: 'potongan_gaji', label: 'Laporan Potongan Gaji (Output 11 & 15)', group: 'Potongan Gaji' },
  { id: 'penarikan', label: 'Laporan Penarikan Simpanan (Output 22)', group: 'Penarikan' },
  { id: 'perubahan_data', label: 'Laporan Perubahan Data Anggota (Output 20)', group: 'Perubahan Data' },
];

export const LaporanPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isManajer = user?.peran === 'MANAJER';

  const [tab, setTab] = useState<'buat' | 'arsip'>('buat');
  const [kategori, setKategori] = useState('saldo_koperasi');
  const [periode, setPeriode] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [noAnggota, setNoAnggota] = useState('64362723');
  const [arsipKode, setArsipKode] = useState<'A' | 'N' | 'C'>('C');
  const [members, setMembers] = useState<any[]>([]);

  const [report, setReport] = useState<any>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Arsip Dokumen Keluaran (23 outputs)
  const [arsipRows, setArsipRows] = useState<any[]>([]);
  const [loadingArsip, setLoadingArsip] = useState(false);
  const [statusArsipFilter, setStatusArsipFilter] = useState('');

  useEffect(() => {
    apiFetch<any>('/anggota?limit=100').then((r) => setMembers(r.data || [])).catch(() => {});
  }, []);

  const loadPreview = useCallback(async () => {
    setLoadingReport(true);
    try {
      const qs = new URLSearchParams({
        kategori,
        periode,
        start_date: startDate,
        end_date: endDate,
        no_anggota: kategori === 'riwayat_transaksi_anggota' ? noAnggota : '',
      });
      const res = await apiFetch<any>(`/laporan/generate?${qs}`);
      setReport(res);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoadingReport(false);
    }
  }, [kategori, periode, startDate, endDate, noAnggota, showToast]);

  useEffect(() => {
    if (tab === 'buat') loadPreview();
  }, [tab, loadPreview]);

  const loadArsip = useCallback(async () => {
    setLoadingArsip(true);
    try {
      const qs = new URLSearchParams({ status_persetujuan: statusArsipFilter, limit: '50' });
      const res = await apiFetch<any>(`/laporan/arsip?${qs}`);
      setArsipRows(res.data || []);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoadingArsip(false);
    }
  }, [statusArsipFilter, showToast]);

  useEffect(() => {
    if (tab === 'arsip') loadArsip();
  }, [tab, loadArsip]);

  const handleArsipkan = async () => {
    if (!report) return;
    try {
      const res = await apiFetch<any>('/laporan/arsip', {
        method: 'POST',
        body: JSON.stringify({
          kategori,
          periode: periode || new Date().toISOString().slice(0, 7),
          arsip: arsipKode,
          no_anggota: kategori === 'riwayat_transaksi_anggota' ? noAnggota : null,
          data_snapshot: report.summary,
        }),
      });
      showToast(res.message, 'success');
      setTab('arsip');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleKeputusanLaporan = async (id: number, status_persetujuan: 'DISETUJUI' | 'DITOLAK') => {
    try {
      const res = await apiFetch<any>(`/laporan/arsip/${id}/keputusan`, {
        method: 'POST',
        body: JSON.stringify({ status_persetujuan }),
      });
      showToast(res.message, 'success');
      loadArsip();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const getTableHeadersAndBody = () => {
    if (!report || !report.rows || report.rows.length === 0) return { headers: [], body: [] };
    const sample = report.rows[0];
    const keys = Object.keys(sample).filter((k) => k !== 'is_demo');
    const headers = keys.map((k) => k.replace(/_/g, ' ').toUpperCase());
    const body = report.rows.map((r: any) =>
      keys.map((k) => {
        const val = r[k];
        if (val === null || val === undefined) return '-';
        if (['jumlah', 'saldo_pokok', 'saldo_wajib', 'saldo_sukarela', 'total_simpanan', 'sisa_pinjaman', 'saldo_sebelum', 'saldo_sesudah', 'jumlah_ajuan', 'jumlah_disetujui', 'wajib', 'angsuran', 'total', 'pokok', 'jasa', 'saldo_sisa'].includes(k)) {
          return formatRupiah(val);
        }
        if (k.includes('tgl') || k === 'tanggal') return formatShortDate(val);
        return String(val);
      })
    );
    return { headers, body };
  };

  const handleExportPdf = () => {
    if (!report) return;
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(14);
    doc.text(report.koperasi.nama, 14, 15);
    doc.setFontSize(10);
    doc.text(`${report.koperasi.alamat} | Telp. ${report.koperasi.telp}`, 14, 21);
    doc.setFontSize(12);
    doc.text(report.judul.toUpperCase(), 14, 30);
    doc.setFontSize(9);
    doc.text(`Periode: ${report.periode}`, 14, 36);

    const { headers, body } = getTableHeadersAndBody();
    autoTable(doc, {
      startY: 41,
      head: [headers],
      body,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [23, 52, 94] },
    });

    doc.save(`${kategori}_${new Date().toISOString().slice(0, 10)}.pdf`);
    showToast('Laporan berhasil diekspor ke PDF.', 'success');
  };

  const handleExportExcel = () => {
    if (!report || !report.rows) return;
    const ws = XLSX.utils.json_to_sheet(report.rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Laporan');
    XLSX.writeFile(wb, `${kategori}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    showToast('Laporan berhasil diekspor ke Excel (.xlsx).', 'success');
  };

  const { headers, body } = getTableHeadersAndBody();

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('buat')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold ${
              tab === 'buat' ? 'bg-primary text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileBarChart2 className="w-4 h-4" /> Buat &amp; Pratinjau Laporan
          </button>
          <button
            onClick={() => setTab('arsip')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold ${
              tab === 'arsip' ? 'bg-primary text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Archive className="w-4 h-4" /> Arsip &amp; Persetujuan Manajer (dokumen_keluaran)
          </button>
        </div>
      </div>

      {tab === 'buat' && (
        <>
          {/* Filter Laporan */}
          <div className="no-print bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">Jenis Laporan (12 Kategori / 23 Output)</label>
                <select
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                >
                  {REPORT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Periode Bulan (opsional)</label>
                <input
                  type="month"
                  value={periode}
                  onChange={(e) => setPeriode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              {kategori === 'riwayat_transaksi_anggota' ? (
                <div>
                  <label className="block font-semibold mb-1">Pilih Anggota *</label>
                  <select
                    value={noAnggota}
                    onChange={(e) => setNoAnggota(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {members.map((m) => (
                      <option key={m.no_anggota} value={m.no_anggota}>{m.no_anggota} - {m.nama}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block font-semibold mb-1">Kode Arsip</label>
                  <select
                    value={arsipKode}
                    onChange={(e) => setArsipKode(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="C">C - Kronologis</option>
                    <option value="A">A - Alfabetis</option>
                    <option value="N">N - Numerik</option>
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-500">Rentang Tanggal:</span>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                <span>s/d</span>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>

              <div className="flex flex-wrap gap-2">
                <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Printer className="w-3.5 h-3.5" /> Cetak
                </button>
                <button onClick={handleExportPdf} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
                  <FileDown className="w-3.5 h-3.5 text-rose-600" /> Export PDF
                </button>
                <button onClick={handleExportExcel} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Export Excel
                </button>
                <button onClick={handleArsipkan} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white font-semibold hover:opacity-90">
                  <Send className="w-3.5 h-3.5" /> Arsipkan &amp; Ajukan ke Manajer
                </button>
              </div>
            </div>
          </div>

          {/* Pratinjau Dokumen Laporan */}
          <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
            {loadingReport ? (
              <LoadingBlock />
            ) : report ? (
              <div className="space-y-4 text-xs">
                <KopSurat nama={report.koperasi.nama} alamat={report.koperasi.alamat} telp={report.koperasi.telp} />
                <div className="text-center mb-4">
                  <h2 className="text-base font-extrabold uppercase">{report.judul}</h2>
                  <p className="text-slate-600">Periode: {report.periode} · Referensi Output {report.output_no}</p>
                </div>

                {report.anggota && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div><span className="text-slate-500">No. Anggota:</span> <strong className="font-mono">{report.anggota.no_anggota}</strong></div>
                    <div><span className="text-slate-500">Nama:</span> <strong>{report.anggota.nama}</strong></div>
                    <div><span className="text-slate-500">Bagian:</span> <strong>{report.anggota.bagian}</strong></div>
                    <div><span className="text-slate-500">Status:</span> <strong>{report.anggota.status}</strong></div>
                  </div>
                )}

                {/* Ringkasan Angka */}
                {report.summary && (
                  <div className="space-y-3 my-3">
                    {report.summary.saldo_awal && report.summary.saldo_akhir && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                          <p className="text-[10px] uppercase font-bold text-slate-500 mb-1">Saldo Awal Simpanan</p>
                          <p>Pokok: <strong>{formatRupiah(report.summary.saldo_awal.POKOK)}</strong> · Wajib: <strong>{formatRupiah(report.summary.saldo_awal.WAJIB)}</strong> · Sukarela: <strong>{formatRupiah(report.summary.saldo_awal.SUKARELA)}</strong></p>
                          <p className="mt-1">Total Awal: <strong>{formatRupiah(report.summary.saldo_awal.TOTAL)}</strong></p>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                          <p className="text-[10px] uppercase font-bold text-emerald-700 mb-1">Saldo Akhir Simpanan</p>
                          <p>Pokok: <strong>{formatRupiah(report.summary.saldo_akhir.POKOK)}</strong> · Wajib: <strong>{formatRupiah(report.summary.saldo_akhir.WAJIB)}</strong> · Sukarela: <strong>{formatRupiah(report.summary.saldo_akhir.SUKARELA)}</strong></p>
                          <p className="mt-1">Total Akhir: <strong>{formatRupiah(report.summary.saldo_akhir.TOTAL)}</strong></p>
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {Object.entries(report.summary).map(([k, v]) => {
                        if (typeof v === 'object' && v !== null) return null;
                        const isMoney = k.includes('total') || k.includes('saldo') || k.includes('sisa') || k.includes('wajib') || k.includes('angsuran') || k.includes('potongan');
                        return (
                          <div key={k} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                            <p className="text-[10px] uppercase font-bold text-slate-500">{k.replace(/_/g, ' ')}</p>
                            <p className="text-sm font-extrabold mt-0.5">
                              {isMoney && !k.includes('jumlah') ? formatRupiah(v as number) : String(v)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {body.length === 0 ? (
                  <EmptyState title="Tidak ada baris data pada filter ini" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-300 text-xs">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-300 p-2 text-left">No</th>
                          {headers.map((h) => (
                            <th key={h} className="border border-slate-300 p-2 text-left">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {body.map((row: string[], idx: number) => (
                          <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50/70' : ''}>
                            <td className="border border-slate-300 p-2">{idx + 1}</td>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="border border-slate-300 p-2">{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex justify-between pt-8 mt-6 border-t border-slate-200">
                  <div className="text-center"><p>Disusun oleh, Pengurus Koperasi</p><p className="mt-12 font-bold underline">Muhammad Riyad Anwari</p></div>
                  <div className="text-center"><p>Diperiksa &amp; Disetujui, Manajer Koperasi</p><p className="mt-12 font-bold underline">Zaky Habib Zeneti</p></div>
                </div>
              </div>
            ) : null}
          </div>
        </>
      )}

      {tab === 'arsip' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold">Arsip Dokumen Keluaran &amp; Persetujuan Manajer</h3>
              <p className="text-xs text-slate-500">Mencatat kuitansi, bukti transaksi, dan laporan operasional (A: Alfabetis, N: Numerik, C: Kronologis)</p>
            </div>
            <select
              value={statusArsipFilter}
              onChange={(e) => setStatusArsipFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">Semua Status</option>
              <option value="MENUNGGU">MENUNGGU</option>
              <option value="DISETUJUI">DISETUJUI</option>
              <option value="DITOLAK">DITOLAK</option>
            </select>
          </div>

          {loadingArsip ? (
            <LoadingBlock />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase text-[11px] border-b border-slate-200 dark:border-slate-800">
                    <th className="py-3 px-4">No. Dokumen</th>
                    <th className="py-3 px-4">Jenis Dokumen</th>
                    <th className="py-3 px-4">Tanggal / Periode</th>
                    <th className="py-3 px-4">Tujuan &amp; Arsip</th>
                    <th className="py-3 px-4">Status</th>
                    {isManajer && <th className="py-3 px-4 text-right">Persetujuan Manajer</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {arsipRows.map((d) => (
                    <tr key={d.id_dokumen}>
                      <td className="py-3 px-4 font-mono font-semibold">
                        {d.no_dokumen} <DemoBadge isDemo={d.is_demo} />
                      </td>
                      <td className="py-3 px-4 font-bold">{d.jenis_dokumen}{d.nama_anggota ? ` (${d.nama_anggota})` : ''}</td>
                      <td className="py-3 px-4">{formatShortDate(d.tanggal)} {d.periode ? `· ${d.periode}` : ''}</td>
                      <td className="py-3 px-4">{d.tujuan} · Kode {d.arsip}</td>
                      <td className="py-3 px-4"><StatusBadge status={d.status_persetujuan} /></td>
                      {isManajer && (
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                          {d.tujuan === 'MANAJER' && d.status_persetujuan === 'MENUNGGU' && (
                            <>
                              <button
                                onClick={() => handleKeputusanLaporan(d.id_dokumen, 'DISETUJUI')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Setujui
                              </button>
                              <button
                                onClick={() => handleKeputusanLaporan(d.id_dokumen, 'DITOLAK')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Tolak
                              </button>
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
