import React, { useEffect, useState, useCallback } from 'react';
import { Send, Download, Upload, CheckCircle2, Info, Search, Printer } from 'lucide-react';
import { apiFetch, apiDownload } from '../services/api';
import { formatRupiah, formatPeriode, formatShortDate, formatDate, todayISO, currentPeriode } from '../utils/format';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { EmptyState, LoadingBlock } from '../components/ui/EmptyState';
import { DocumentModal, KopSurat } from '../components/ui/DocumentModal';

export const PotonganGajiPage: React.FC = () => {
  const { showToast } = useToast();
  const { theme } = useTheme();

  const [periode, setPeriode] = useState('2026-12');
  const [periodeList, setPeriodeList] = useState<string[]>([]);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  // Modal Terima Hasil (Penghubung Q)
  const [terimaOpen, setTerimaOpen] = useState(false);
  const [tglHasil, setTglHasil] = useState(todayISO());
  const [tglPotong, setTglPotong] = useState(todayISO());
  const [hasilPeriksa, setHasilPeriksa] = useState('SESUAI');
  const [csvItems, setCsvItems] = useState<any[] | null>(null);
  const [csvFileName, setCsvFileName] = useState('');

  // Modal Bukti Potongan
  const [buktiRow, setBuktiRow] = useState<any>(null);

  const loadData = useCallback(async (targetPeriode = periode) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ periode: targetPeriode, q });
      const res = await apiFetch<any>(`/potongan-gaji?${qs}`);
      setPeriode(res.periode);
      setPeriodeList(res.periode_list || []);
      setRows(res.data || []);
      setSummary(res.summary || {});
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [periode, q, showToast]);

  useEffect(() => {
    loadData(periode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periode, q]);

  const handleGenerateP = async () => {
    setProcessing(true);
    try {
      const res = await apiFetch<any>('/potongan-gaji/generate', {
        method: 'POST',
        body: JSON.stringify({ periode, tgl_kirim: todayISO() }),
      });
      showToast(res.message, 'success');
      loadData(periode);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      await apiDownload(`/potongan-gaji/export-csv?periode=${periode}`, `potongan_gaji_${periode}.csv`);
      showToast(`CSV laporan potongan (Penghubung P) periode ${periode} berhasil diunduh.`, 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleCsvUpload = (file: File | undefined) => {
    if (!file) return;
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        showToast('Berkas CSV kosong atau tidak memiliki baris data.', 'error');
        return;
      }
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const idxNo = headers.indexOf('no_anggota');
      const idxWajib = headers.indexOf('wajib');
      const idxAngsuran = headers.indexOf('angsuran');
      if (idxNo === -1) {
        showToast('Kolom no_anggota tidak ditemukan pada berkas CSV.', 'error');
        return;
      }
      const parsed: any[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (!cols[idxNo]) continue;
        parsed.push({
          no_anggota: cols[idxNo],
          wajib: idxWajib >= 0 ? Number(cols[idxWajib]) : undefined,
          angsuran: idxAngsuran >= 0 ? Number(cols[idxAngsuran]) : undefined,
        });
      }
      setCsvItems(parsed);
      showToast(`${parsed.length} baris hasil potongan dibaca dari CSV.`, 'info');
    };
    reader.readAsText(file);
  };

  const handleTerimaQ = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    try {
      const res = await apiFetch<any>('/potongan-gaji/terima-hasil', {
        method: 'POST',
        body: JSON.stringify({
          periode,
          tgl_hasil: tglHasil,
          tgl_potong: tglPotong,
          hasil_periksa: hasilPeriksa,
          items: csvItems,
        }),
      });
      showToast(res.message, 'success');
      setTerimaOpen(false);
      setCsvItems(null);
      setCsvFileName('');
      loadData(periode);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  const cellPad = theme.tableDensity === 'compact' ? 'py-2 px-3' : theme.tableDensity === 'relaxed' ? 'py-4 px-4' : 'py-3 px-4';

  const pendingCount = (summary.dikirim || 0) + (summary.diproses || 0);

  return (
    <div className="space-y-5">
      {/* Info Alur P & Q */}
      <div className="bg-blue-50/70 dark:bg-blue-950/30 rounded-2xl border border-blue-200 dark:border-blue-900 p-4 flex items-start gap-3 text-xs">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-slate-900 dark:text-white">
            Mekanisme Pertukaran Data Penghubung P &amp; Q dengan Subsistem Penggajian
          </p>
          <p className="text-slate-600 dark:text-slate-300">
            <strong>Penghubung P (Kirim):</strong> Susun daftar potongan simpanan wajib &amp; cicilan pinjaman lalu ekspor CSV untuk diserahkan ke Subsistem Penggajian.{' '}
            <strong>Penghubung Q (Terima):</strong> Impor berkas CSV hasil potongan (atau konfirmasi batch) untuk memperbarui saldo simpanan wajib, angsuran, dan kas koperasi.{' '}
            <span className="italic text-amber-700 dark:text-amber-300">[Integrasi API eksternal belum tersedia sesuai batasan laporan]</span>
          </p>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <p className="text-xs text-slate-500">Anggota Periode {formatPeriode(periode)}</p>
          <p className="text-lg font-bold mt-1">{summary.jumlah_anggota || 0} Anggota</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Simpanan Wajib</p>
          <p className="text-lg font-bold mt-1">{formatRupiah(summary.total_wajib || 0)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Angsuran Pinjaman</p>
          <p className="text-lg font-bold mt-1">{formatRupiah(summary.total_angsuran || 0)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Potongan Gaji</p>
          <p className="text-lg font-bold mt-1 text-primary">{formatRupiah(summary.total_potongan || 0)}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div>
            <input
              type="month"
              value={periode}
              onChange={(e) => setPeriode(e.target.value || currentPeriode())}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
            />
          </div>
          {periodeList.length > 0 && (
            <select
              value={periode}
              onChange={(e) => setPeriode(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              {!periodeList.includes(periode) && <option value={periode}>{formatPeriode(periode)}</option>}
              {periodeList.map((p) => <option key={p} value={p}>{formatPeriode(p)}</option>)}
            </select>
          )}
          <div className="relative min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari anggota..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            disabled={processing}
            onClick={handleGenerateP}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:opacity-90"
          >
            <Send className="w-3.5 h-3.5" /> Susun &amp; Kirim Laporan (P)
          </button>
          <button
            disabled={rows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor CSV (P)
          </button>
          <button
            disabled={pendingCount === 0}
            onClick={() => setTerimaOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40"
          >
            <Upload className="w-3.5 h-3.5" /> Catat / Impor Hasil (Q)
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingBlock />
        ) : rows.length === 0 ? (
          <EmptyState
            title={`Belum ada daftar potongan periode ${formatPeriode(periode)}`}
            description="Klik 'Susun & Kirim Laporan (P)' untuk menghasilkan daftar potongan simpanan wajib & angsuran seluruh anggota aktif."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[11px]">
                  <th className={cellPad}>Anggota</th>
                  <th className={cellPad}>Simpanan Wajib</th>
                  <th className={cellPad}>Angsuran Pinjaman</th>
                  <th className={cellPad}>Total Potongan</th>
                  <th className={cellPad}>Tgl Kirim (P)</th>
                  <th className={cellPad}>Tgl Hasil (Q)</th>
                  <th className={cellPad}>Status</th>
                  <th className={`${cellPad} text-right`}>Bukti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((r, i) => (
                  <tr key={r.id_potongan} className={theme.tableStriped && i % 2 === 1 ? 'bg-slate-50/50 dark:bg-slate-800/30' : ''}>
                    <td className={cellPad}>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold">{r.nama}</span>
                        <DemoBadge isDemo={r.is_demo} />
                      </div>
                      <p className="text-[11px] text-slate-500 font-mono">{r.no_anggota} · {r.bagian}</p>
                    </td>
                    <td className={cellPad}>{formatRupiah(r.wajib)}</td>
                    <td className={cellPad}>{formatRupiah(r.angsuran)}</td>
                    <td className={`${cellPad} font-bold`}>{formatRupiah(r.total)}</td>
                    <td className={cellPad}>{formatShortDate(r.tgl_kirim)}</td>
                    <td className={cellPad}>{formatShortDate(r.tgl_hasil)}</td>
                    <td className={cellPad}><StatusBadge status={r.status} /></td>
                    <td className={`${cellPad} text-right`}>
                      {r.status === 'SELESAI' && (
                        <button
                          onClick={() => setBuktiRow(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Printer className="w-3.5 h-3.5" /> Bukti
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Catat / Impor Hasil Potongan (Penghubung Q) */}
      {terimaOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form onSubmit={handleTerimaQ} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full p-6 text-xs space-y-4">
            <h3 className="text-base font-bold">Catat Hasil Potongan dari Penggajian (Penghubung Q)</h3>
            <p className="text-slate-500">
              Periode <strong>{formatPeriode(periode)}</strong> ({pendingCount} anggota menunggu pencatatan hasil).
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Tanggal Terima Hasil (Q) *</label>
                <input required type="date" value={tglHasil} onChange={(e) => setTglHasil(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Tanggal Potong Gaji *</label>
                <input required type="date" value={tglPotong} onChange={(e) => setTglPotong(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Impor Berkas CSV Hasil Potongan (opsional)</label>
              <input type="file" accept=".csv" onChange={(e) => handleCsvUpload(e.target.files?.[0])} className="w-full text-[11px]" />
              {csvFileName && <p className="text-emerald-600 mt-1">Berkas termuat: {csvFileName} ({csvItems?.length} baris)</p>}
              {!csvFileName && <p className="text-slate-400 mt-1">Kosongkan bila seluruh anggota berhasil dipotong sesuai nilai yang dikirim.</p>}
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <p className="font-bold flex items-center gap-1.5 mb-2"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> Pemeriksaan Laporan Hasil (Input 7)</p>
              <select value={hasilPeriksa} onChange={(e) => setHasilPeriksa(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                <option value="SESUAI">SESUAI</option>
                <option value="LENGKAP">LENGKAP</option>
                <option value="TIDAK_SESUAI">TIDAK SESUAI (Tolak)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setTerimaOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Batal</button>
              <button type="submit" disabled={processing} className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
                {processing ? 'Memproses...' : 'Simpan Hasil & Perbarui Saldo'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Print Bukti Potongan Gaji Anggota (Output 12 & 16) */}
      <DocumentModal open={Boolean(buktiRow)} title="Bukti Potongan Gaji Anggota" onClose={() => setBuktiRow(null)}>
        {buktiRow && (
          <div className="max-w-xl mx-auto border border-slate-300 rounded-xl p-6 text-xs">
            <KopSurat />
            <h2 className="text-center text-sm font-extrabold uppercase">BUKTI POTONGAN GAJI SIMPANAN WAJIB &amp; CICILAN</h2>
            <p className="text-center text-slate-600 mb-4">Periode: {formatPeriode(buktiRow.periode)}</p>
            <div className="space-y-2 border-y border-slate-200 py-4 my-3">
              <div className="grid grid-cols-3"><span className="font-semibold">Nomor Anggota</span><span className="col-span-2 font-mono">: {buktiRow.no_anggota}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Nama Anggota</span><span className="col-span-2 font-bold">: {buktiRow.nama}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Bagian</span><span className="col-span-2">: {buktiRow.bagian}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Tanggal Potong</span><span className="col-span-2">: {formatDate(buktiRow.tgl_potong)}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Potongan Simpanan Wajib</span><span className="col-span-2">: {formatRupiah(buktiRow.wajib)}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Potongan Angsuran Pinjaman</span><span className="col-span-2">: {formatRupiah(buktiRow.angsuran)}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Total Potongan</span><span className="col-span-2 font-bold text-sm">: {formatRupiah(buktiRow.total)}</span></div>
            </div>
            <div className="flex justify-end mt-8 pt-4">
              <div className="text-center"><p>Pengurus Koperasi,</p><p className="mt-10 font-bold underline">{buktiRow.pencatat || 'Muhammad Riyad Anwari'}</p></div>
            </div>
          </div>
        )}
      </DocumentModal>
    </div>
  );
};
