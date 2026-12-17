import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Printer, Upload, X, CheckCircle2, Eye, FileText } from 'lucide-react';
import { apiFetch } from '../services/api';
import { formatRupiah, formatShortDate, formatDate, todayISO } from '../utils/format';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { Pagination } from '../components/ui/Pagination';
import { EmptyState, LoadingBlock } from '../components/ui/EmptyState';
import { DocumentModal, KopSurat } from '../components/ui/DocumentModal';

export const SimpananPage: React.FC = () => {
  const { showToast } = useToast();
  const { theme } = useTheme();

  const [rows, setRows] = useState<any[]>([]);
  const [ringkasan, setRingkasan] = useState({ pokok: 0, wajib: 0, sukarela: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [jenisFilter, setJenisFilter] = useState('');
  const [q, setQ] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });

  // Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [members, setMembers] = useState<any[]>([]);
  const [paramsMap, setParamsMap] = useState<Record<string, string>>({});
  const [selectedSaldo, setSelectedSaldo] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    no_anggota: '',
    jenis: 'SUKARELA',
    cara_setor: 'TUNAI',
    tanggal: todayISO(),
    jumlah: '',
    hasil_periksa: 'SESUAI',
    lampiran: 'Slip Setoran Simpanan & Kartu Anggota',
  });
  const [fileLampiran, setFileLampiran] = useState<File | null>(null);

  // Kuitansi & Detail preview
  const [kuitansi, setKuitansi] = useState<any>(null);
  const [detailTx, setDetailTx] = useState<any>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        jenis: jenisFilter,
        q,
        start_date: startDate,
        end_date: endDate,
        page: String(page),
        limit: '12',
      });
      const res = await apiFetch<any>(`/simpanan?${qs}`);
      setRows(res.data);
      setRingkasan(res.ringkasan);
      setPagination(res.pagination);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [jenisFilter, q, startDate, endDate, page, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openForm = async () => {
    setFormOpen(true);
    try {
      const [mRes, pRes] = await Promise.all([
        apiFetch<any>('/anggota?limit=100'),
        apiFetch<any>('/parameter'),
      ]);
      setMembers(mRes.data || []);
      const map: Record<string, string> = {};
      for (const p of pRes.data || []) map[p.kode_parameter] = p.nilai;
      setParamsMap(map);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!form.no_anggota) {
      setSelectedSaldo(null);
      return;
    }
    apiFetch<any>(`/simpanan/saldo/${form.no_anggota}`)
      .then((r) => {
        setSelectedSaldo(r);
        if (!r.anggota.pokok_lunas) {
          setForm((prev) => ({
            ...prev,
            jenis: 'POKOK',
            jumlah: paramsMap.SIMPANAN_POKOK || '100000',
          }));
        }
      })
      .catch(() => {});
  }, [form.no_anggota, paramsMap]);

  const handleJenisChange = (jenis: string) => {
    let defaultJumlah = form.jumlah;
    if (jenis === 'POKOK') defaultJumlah = paramsMap.SIMPANAN_POKOK || '100000';
    if (jenis === 'WAJIB') defaultJumlah = paramsMap.SIMPANAN_WAJIB || '50000';
    setForm({ ...form, jenis, jumlah: defaultJumlah });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (fileLampiran) fd.append('lampiran_file', fileLampiran);

      const res = await apiFetch<any>('/simpanan', { method: 'POST', body: fd });
      showToast(res.message, 'success');
      setFormOpen(false);
      setFileLampiran(null);
      loadData();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const cellPad = theme.tableDensity === 'compact' ? 'py-2 px-3' : theme.tableDensity === 'relaxed' ? 'py-4 px-4' : 'py-3 px-4';

  const saldoSaatIni = selectedSaldo ? selectedSaldo.saldo[form.jenis] || 0 : 0;
  const perkiraanSesudah = saldoSaatIni + (Number(form.jumlah) || 0);

  return (
    <div className="space-y-5">
      {/* Ringkasan Saldo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Simpanan Pokok</p>
          <p className="text-lg font-bold mt-1">{formatRupiah(ringkasan.pokok)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Simpanan Wajib</p>
          <p className="text-lg font-bold mt-1">{formatRupiah(ringkasan.wajib)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Simpanan Sukarela</p>
          <p className="text-lg font-bold mt-1">{formatRupiah(ringkasan.sukarela)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <p className="text-xs text-slate-500">Akumulasi Seluruh Simpanan</p>
          <p className="text-lg font-bold mt-1 text-emerald-600">{formatRupiah(ringkasan.total)}</p>
        </div>
      </div>

      {/* Filter & Tabs */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: '', label: 'Semua Jenis' },
              { id: 'POKOK', label: 'Simpanan Pokok' },
              { id: 'WAJIB', label: 'Simpanan Wajib' },
              { id: 'SUKARELA', label: 'Simpanan Sukarela' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => { setJenisFilter(t.id); setPage(1); }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  jenisFilter === t.id
                    ? 'bg-primary text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            onClick={openForm}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:opacity-90"
          >
            <Plus className="w-4 h-4" /> Input Setoran Simpanan
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Cari nama, no. anggota, no. bukti..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
          <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs" />
          <span className="text-xs text-slate-400">s/d</span>
          <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs" />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingBlock />
        ) : rows.length === 0 ? (
          <EmptyState title="Belum ada transaksi simpanan" description="Catat setoran simpanan pokok atau sukarela anggota." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[11px]">
                    <th className={cellPad}>No. Bukti</th>
                    <th className={cellPad}>Tanggal</th>
                    <th className={cellPad}>Anggota</th>
                    <th className={cellPad}>Jenis</th>
                    <th className={cellPad}>Sumber / Cara</th>
                    <th className={cellPad}>Jumlah</th>
                    <th className={cellPad}>Saldo Sesudah</th>
                    <th className={`${cellPad} text-right`}>Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((r, i) => (
                    <tr key={r.id_simpanan} className={theme.tableStriped && i % 2 === 1 ? 'bg-slate-50/50 dark:bg-slate-800/30' : ''}>
                      <td className={`${cellPad} font-mono font-semibold`}>
                        {r.no_bukti}
                        <div className="mt-0.5"><DemoBadge isDemo={r.is_demo} /></div>
                      </td>
                      <td className={cellPad}>{formatShortDate(r.tanggal)}</td>
                      <td className={cellPad}>
                        <p className="font-bold">{r.nama}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{r.no_anggota} · {r.bagian}</p>
                      </td>
                      <td className={cellPad}><StatusBadge status={r.jenis} /></td>
                      <td className={cellPad}>{r.sumber}{r.cara_setor ? ` (${r.cara_setor})` : ''}</td>
                      <td className={`${cellPad} font-bold text-emerald-600`}>+ {formatRupiah(r.jumlah)}</td>
                      <td className={`${cellPad} font-semibold`}>{formatRupiah(r.saldo_sesudah)}</td>
                      <td className={`${cellPad} text-right whitespace-nowrap space-x-1.5`}>
                        <button
                          onClick={() => setDetailTx(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                        >
                          <Eye className="w-3.5 h-3.5" /> Detail
                        </button>
                        <button
                          onClick={() => setKuitansi(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                        >
                          <Printer className="w-3.5 h-3.5" /> Kuitansi
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={pagination.page} totalPages={pagination.total_pages} total={pagination.total} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Modal Input Setoran */}
      {formOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-xl w-full p-6 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold">Catat Setoran Simpanan (Proses 02 / 03)</h3>
                <p className="text-xs text-slate-500">Simpanan wajib &amp; sukarela ditolak otomatis jika anggota belum AKTIF</p>
              </div>
              <button onClick={() => setFormOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Pilih Anggota *</label>
                <select required value={form.no_anggota} onChange={(e) => setForm({ ...form, no_anggota: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="">-- Pilih Anggota --</option>
                  {members.map((m) => (
                    <option key={m.no_anggota} value={m.no_anggota}>
                      {m.no_anggota} - {m.nama} ({m.status})
                    </option>
                  ))}
                </select>
              </div>

              {selectedSaldo && (
                <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900 flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="text-slate-500">Status Anggota:</span>{' '}
                    <StatusBadge status={selectedSaldo.anggota.status} />
                  </div>
                  <div>
                    <span className="text-slate-500">Saldo {form.jenis} Saat Ini:</span>{' '}
                    <strong>{formatRupiah(saldoSaatIni)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Perkiraan Saldo Sesudah:</span>{' '}
                    <strong className="text-emerald-600">{formatRupiah(perkiraanSesudah)}</strong>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Jenis Simpanan *</label>
                  <select value={form.jenis} onChange={(e) => handleJenisChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <option value="POKOK">POKOK (Aktivasi Anggota)</option>
                    <option value="SUKARELA">SUKARELA</option>
                    <option value="WAJIB">WAJIB (Setoran Langsung)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Cara Setor *</label>
                  <select value={form.cara_setor} onChange={(e) => setForm({ ...form, cara_setor: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <option value="TUNAI">TUNAI</option>
                    <option value="TRANSFER">TRANSFER</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tanggal Transaksi *</label>
                  <input required type="date" value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Jumlah Setoran (Rp) *</label>
                  <input required type="number" min={1} value={form.jumlah} onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                    placeholder="Contoh: 100000" className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Pemeriksaan Bukti Setoran (dokumen_masuk)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Hasil Pemeriksaan *</label>
                    <select value={form.hasil_periksa} onChange={(e) => setForm({ ...form, hasil_periksa: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                      <option value="SESUAI">SESUAI</option>
                      <option value="LENGKAP">LENGKAP</option>
                      <option value="TIDAK_SESUAI">TIDAK SESUAI (Tolak)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Unggah Bukti Setoran (opsional)</label>
                    <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span className="truncate">{fileLampiran ? fileLampiran.name : 'Pilih JPG/PNG/PDF'}</span>
                      <input type="file" accept=".jpg,.jpeg,.png,.pdf" className="hidden" onChange={(e) => setFileLampiran(e.target.files?.[0] || null)} />
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-primary text-white font-semibold hover:opacity-90 disabled:opacity-60">
                  {saving ? 'Menyimpan...' : 'Simpan Setoran & Perbarui Kas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Transaksi Modal */}
      {detailTx && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 text-xs space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold">Detail Transaksi Simpanan</h3>
              <button onClick={() => setDetailTx(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between"><span className="text-slate-500">No. Bukti</span><strong className="font-mono">{detailTx.no_bukti}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Anggota</span><strong>{detailTx.nama} ({detailTx.no_anggota})</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Jenis / Sumber</span><strong>{detailTx.jenis} · {detailTx.sumber}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Tanggal</span><strong>{formatDate(detailTx.tanggal)}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Jumlah Setoran</span><strong className="text-emerald-600">{formatRupiah(detailTx.jumlah)}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Saldo Sesudah</span><strong>{formatRupiah(detailTx.saldo_sesudah)}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Dicatat Oleh</span><strong>{detailTx.pencatat || 'Muhammad Riyad Anwari'}</strong></div>
              {detailTx.hasil_periksa && (
                <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Pemeriksaan Dokumen</span>
                  <StatusBadge status={detailTx.hasil_periksa} />
                </div>
              )}
              {detailTx.file_path && (
                <div className="pt-2">
                  <a href={detailTx.file_path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-primary font-semibold hover:underline">
                    <FileText className="w-3.5 h-3.5" /> Lihat Berkas Bukti Setoran Terunggah
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Kuitansi Simpanan Modal */}
      <DocumentModal open={Boolean(kuitansi)} title={`Kuitansi Simpanan (${kuitansi?.no_bukti || ''})`} onClose={() => setKuitansi(null)}>
        {kuitansi && (
          <div className="max-w-xl mx-auto border border-slate-300 rounded-xl p-6">
            <KopSurat />
            <h2 className="text-center text-sm font-extrabold uppercase tracking-wide">
              {kuitansi.sumber === 'POTONG_GAJI'
                ? 'BUKTI POTONGAN SIMPANAN WAJIB'
                : `KUITANSI SIMPANAN ${kuitansi.jenis}`}
            </h2>
            <p className="text-center text-xs text-slate-600 mb-4">No: {kuitansi.no_bukti}</p>
            <div className="space-y-2 text-xs border-y border-slate-200 py-4 my-3">
              <div className="grid grid-cols-3"><span className="font-semibold">Nomor Anggota</span><span className="col-span-2 font-mono">: {kuitansi.no_anggota}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Nama Anggota</span><span className="col-span-2 font-bold">: {kuitansi.nama}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Bagian</span><span className="col-span-2">: {kuitansi.bagian}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Tanggal Transaksi</span><span className="col-span-2">: {formatDate(kuitansi.tanggal)}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Jenis / Sumber</span><span className="col-span-2">: {kuitansi.jenis} / {kuitansi.sumber} {kuitansi.cara_setor ? `(${kuitansi.cara_setor})` : ''}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Jumlah Setoran</span><span className="col-span-2 font-bold text-sm">: {formatRupiah(kuitansi.jumlah)}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Saldo Sesudah</span><span className="col-span-2 font-bold">: {formatRupiah(kuitansi.saldo_sesudah)}</span></div>
            </div>
            <div className="flex justify-between text-xs mt-8 pt-4">
              <div className="text-center"><p>Anggota,</p><p className="mt-10 font-bold underline">{kuitansi.nama}</p></div>
              <div className="text-center"><p>Dicatat oleh Pengurus,</p><p className="mt-10 font-bold underline">{kuitansi.pencatat || 'Muhammad Riyad Anwari'}</p></div>
            </div>
          </div>
        )}
      </DocumentModal>
    </div>
  );
};
