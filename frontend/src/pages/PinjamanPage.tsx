import React, { useEffect, useState, useCallback } from 'react';
import {
  HandCoins,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Banknote,
  FileText,
  X,
  Upload,
  Calculator,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { formatRupiah, formatShortDate, formatDate, todayISO } from '../utils/format';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { Pagination } from '../components/ui/Pagination';
import { EmptyState, LoadingBlock } from '../components/ui/EmptyState';
import { DocumentModal, KopSurat } from '../components/ui/DocumentModal';
import { ConfirmModal } from '../components/ui/ConfirmModal';

const STATUS_STEPS = ['DIAJUKAN', 'DISETUJUI', 'CAIR', 'LUNAS'];

export const PinjamanPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { theme } = useTheme();
  const isManajer = user?.peran === 'MANAJER';
  const isPengurus = user?.peran === 'PENGURUS';

  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });

  // Detail & Document Print
  const [detail, setDetail] = useState<any>(null);
  const [docType, setDocType] = useState<'REKOMENDASI' | 'SK' | 'PENCAIRAN' | null>(null);

  // Pengurus: Ajukan Pinjaman
  const [ajukanOpen, setAjukanOpen] = useState(false);
  const [members, setMembers] = useState<any[]>([]);
  const [simulasi, setSimulasi] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    no_anggota: '',
    tgl_ajuan: todayISO(),
    jumlah_ajuan: '5000000',
    jangka_bulan: '10',
    keperluan: '',
    gaji_saat_ajuan: '4500000',
    cara_bayar: 'POTONG_GAJI',
    hasil_periksa: 'LENGKAP',
    lampiran: 'Kartu Anggota, Formulir Pengajuan Pinjaman, Slip Gaji Terbaru',
    rekomendasi_override: '',
  });
  const [fileLampiran, setFileLampiran] = useState<File | null>(null);

  // Manajer: Keputusan
  const [keputusanTarget, setKeputusanTarget] = useState<any>(null);
  const [keputusanForm, setKeputusanForm] = useState({
    keputusan: 'SETUJU',
    jumlah_disetujui: '',
    tgl_keputusan: todayISO(),
    catatan_keputusan: '',
  });

  // Pengurus: Cairkan
  const [cairTarget, setCairTarget] = useState<any>(null);
  const [cairForm, setCairForm] = useState({
    tgl_cair: todayISO(),
    hasil_periksa: 'LENGKAP',
    lampiran: 'Surat Perjanjian Pinjaman Bermaterai & Tanda Tangan Anggota',
  });
  const [filePerjanjian, setFilePerjanjian] = useState<File | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: statusFilter, q, page: String(page), limit: '12' });
      const res = await apiFetch<any>(`/pinjaman?${qs}`);
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q, page, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAjukan = async () => {
    setAjukanOpen(true);
    try {
      const res = await apiFetch<any>('/anggota?status=AKTIF&limit=100');
      setMembers(res.data || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!ajukanOpen || !form.jumlah_ajuan || !form.jangka_bulan || !form.gaji_saat_ajuan) return;
    const qs = new URLSearchParams({
      no_anggota: form.no_anggota,
      jumlah_ajuan: form.jumlah_ajuan,
      jangka_bulan: form.jangka_bulan,
      gaji_saat_ajuan: form.gaji_saat_ajuan,
    });
    apiFetch<any>(`/pinjaman/simulasi?${qs}`).then(setSimulasi).catch(() => {});
  }, [ajukanOpen, form.no_anggota, form.jumlah_ajuan, form.jangka_bulan, form.gaji_saat_ajuan]);

  const handleAjukan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (fileLampiran) fd.append('lampiran_file', fileLampiran);
      const res = await apiFetch<any>('/pinjaman/ajukan', { method: 'POST', body: fd });
      showToast(res.message, 'success');
      setAjukanOpen(false);
      setFileLampiran(null);
      loadData();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (id: number) => {
    try {
      const res = await apiFetch<any>(`/pinjaman/${id}`);
      setDetail(res);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const submitKeputusan = async () => {
    if (!keputusanTarget) return;
    setSaving(true);
    try {
      const res = await apiFetch<any>(`/pinjaman/${keputusanTarget.id_pinjaman}/keputusan`, {
        method: 'POST',
        body: JSON.stringify(keputusanForm),
      });
      showToast(res.message, 'success');
      setKeputusanTarget(null);
      loadData();
      if (detail?.pinjaman?.id_pinjaman === keputusanTarget.id_pinjaman) openDetail(keputusanTarget.id_pinjaman);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitCair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cairTarget) return;
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(cairForm).forEach(([k, v]) => fd.append(k, v));
      if (filePerjanjian) fd.append('lampiran_file', filePerjanjian);
      const res = await apiFetch<any>(`/pinjaman/${cairTarget.id_pinjaman}/cairkan`, {
        method: 'POST',
        body: fd,
      });
      showToast(res.message, 'success');
      setCairTarget(null);
      setFilePerjanjian(null);
      loadData();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const cellPad = theme.tableDensity === 'compact' ? 'py-2 px-3' : theme.tableDensity === 'relaxed' ? 'py-4 px-4' : 'py-3 px-4';

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Cari anggota, no. rekomendasi/SK/perjanjian..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="">Semua Status</option>
            <option value="DIAJUKAN">DIAJUKAN (Menunggu Manajer)</option>
            <option value="DISETUJUI">DISETUJUI (Siap Dicairkan)</option>
            <option value="DITOLAK">DITOLAK</option>
            <option value="CAIR">CAIR (Berjalan)</option>
            <option value="LUNAS">LUNAS</option>
          </select>
        </div>

        {isPengurus && (
          <button
            onClick={openAjukan}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:opacity-90 shrink-0"
          >
            <Plus className="w-4 h-4" /> Ajukan &amp; Analisis Pinjaman
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingBlock />
        ) : rows.length === 0 ? (
          <EmptyState icon={HandCoins} title="Belum ada data pinjaman" description="Pengurus mengajukan dan menganalisis kelayakan; Manajer memutuskan persetujuan." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[11px]">
                    <th className={cellPad}>Anggota</th>
                    <th className={cellPad}>Tgl Ajuan</th>
                    <th className={cellPad}>Ajuan / Disetujui</th>
                    <th className={cellPad}>Analisis Pengurus</th>
                    <th className={cellPad}>Sisa Pinjaman</th>
                    <th className={cellPad}>Status</th>
                    <th className={`${cellPad} text-right`}>Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((r, i) => (
                    <tr key={r.id_pinjaman} className={theme.tableStriped && i % 2 === 1 ? 'bg-slate-50/50 dark:bg-slate-800/30' : ''}>
                      <td className={cellPad}>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold">{r.nama}</span>
                          <DemoBadge isDemo={r.is_demo} />
                        </div>
                        <p className="text-[11px] text-slate-500 font-mono">{r.no_anggota} · {r.bagian}</p>
                      </td>
                      <td className={cellPad}>
                        <p>{formatShortDate(r.tgl_ajuan)}</p>
                        <p className="text-[11px] text-slate-500">{r.jangka_bulan} bln · {r.cara_bayar}</p>
                      </td>
                      <td className={cellPad}>
                        <p className="font-bold">{formatRupiah(r.jumlah_ajuan)}</p>
                        {r.jumlah_disetujui > 0 && (
                          <p className="text-[11px] text-emerald-600">Disetujui: {formatRupiah(r.jumlah_disetujui)}</p>
                        )}
                      </td>
                      <td className={cellPad}>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge status={r.rekomendasi} />
                          <span className="text-[11px] text-slate-500">({r.rasio_potongan}%)</span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">{r.no_rekomendasi}</p>
                      </td>
                      <td className={`${cellPad} font-bold`}>{formatRupiah(r.sisa_pinjaman)}</td>
                      <td className={cellPad}><StatusBadge status={r.status} /></td>
                      <td className={`${cellPad} text-right whitespace-nowrap space-x-1.5`}>
                        <button
                          onClick={() => openDetail(r.id_pinjaman)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                        >
                          Detail
                        </button>
                        {isManajer && r.status === 'DIAJUKAN' && (
                          <button
                            onClick={() => {
                              setKeputusanTarget(r);
                              setKeputusanForm({
                                keputusan: 'SETUJU',
                                jumlah_disetujui: String(r.jumlah_ajuan),
                                tgl_keputusan: todayISO(),
                                catatan_keputusan: '',
                              });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-primary text-white font-semibold hover:opacity-90"
                          >
                            Putuskan
                          </button>
                        )}
                        {isPengurus && r.status === 'DISETUJUI' && (
                          <button
                            onClick={() => setCairTarget(r)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                          >
                            <Banknote className="w-3.5 h-3.5" /> Cairkan
                          </button>
                        )}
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

      {/* Modal Detail Pinjaman & Stepper */}
      {detail && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold">Pinjaman #{detail.pinjaman.id_pinjaman} · {detail.pinjaman.nama}</h3>
                  <StatusBadge status={detail.pinjaman.status} />
                </div>
                <p className="text-xs text-slate-500">{detail.pinjaman.keperluan} · {detail.pinjaman.no_rekomendasi}</p>
              </div>
              <button onClick={() => setDetail(null)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* Stepper alur status */}
              {detail.pinjaman.status !== 'DITOLAK' && (
                <div className="grid grid-cols-4 gap-2">
                  {STATUS_STEPS.map((st, idx) => {
                    const currentIdx = STATUS_STEPS.indexOf(detail.pinjaman.status);
                    const done = idx <= currentIdx;
                    return (
                      <div key={st} className={`p-2.5 rounded-xl border text-center font-bold ${done ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-400 dark:bg-slate-800 dark:border-slate-700'}`}>
                        {idx + 1}. {st}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl">
                <div><span className="text-slate-500">Jumlah Ajuan:</span> <strong className="block">{formatRupiah(detail.pinjaman.jumlah_ajuan)}</strong></div>
                <div><span className="text-slate-500">Gaji Saat Ajuan:</span> <strong className="block">{formatRupiah(detail.pinjaman.gaji_saat_ajuan)}</strong></div>
                <div><span className="text-slate-500">Jasa / Bulan:</span> <strong className="block">{detail.pinjaman.jasa_persen}%</strong></div>
                <div><span className="text-slate-500">Rasio Potongan:</span> <strong className="block">{detail.pinjaman.rasio_potongan}% ({detail.pinjaman.rekomendasi})</strong></div>
                <div><span className="text-slate-500">Keputusan Manajer:</span> <strong className="block">{detail.pinjaman.keputusan || 'Menunggu'} ({detail.pinjaman.no_sk || '-'})</strong></div>
                <div><span className="text-slate-500">Sisa Pinjaman:</span> <strong className="block text-amber-600">{formatRupiah(detail.pinjaman.sisa_pinjaman)}</strong></div>
              </div>

              {/* Tombol cetak output 7, 8, 9 */}
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setDocType('REKOMENDASI')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
                  <FileText className="w-3.5 h-3.5" /> Cetak Rekomendasi (Output 7)
                </button>
                {detail.pinjaman.no_sk && (
                  <button onClick={() => setDocType('SK')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
                    <FileText className="w-3.5 h-3.5" /> Cetak Surat Keputusan (Output 8)
                  </button>
                )}
                {detail.pinjaman.no_bukti_cair && (
                  <button onClick={() => setDocType('PENCAIRAN')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
                    <FileText className="w-3.5 h-3.5" /> Cetak Bukti Pencairan &amp; Jadwal (Output 9)
                  </button>
                )}
              </div>

              {detail.jadwal.length > 0 && (
                <div>
                  <h4 className="font-bold mb-2">Jadwal Angsuran ({detail.jadwal.length} Bulan)</h4>
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-500">
                          <th className="p-2.5">Ke</th>
                          <th className="p-2.5">Jatuh Tempo</th>
                          <th className="p-2.5">Pokok</th>
                          <th className="p-2.5">Jasa</th>
                          <th className="p-2.5">Total</th>
                          <th className="p-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {detail.jadwal.map((j: any) => (
                          <tr key={j.id_jadwal}>
                            <td className="p-2.5 font-semibold">{j.angsuran_ke}</td>
                            <td className="p-2.5">{formatShortDate(j.jatuh_tempo)}</td>
                            <td className="p-2.5">{formatRupiah(j.pokok)}</td>
                            <td className="p-2.5">{formatRupiah(j.jasa)}</td>
                            <td className="p-2.5 font-bold">{formatRupiah(Number(j.pokok) + Number(j.jasa))}</td>
                            <td className="p-2.5"><StatusBadge status={j.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Pengurus: Ajukan & Analisis Kelayakan */}
      {ajukanOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-2xl w-full p-6 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold">Pengajuan &amp; Analisis Kelayakan Pinjaman (Proses 04)</h3>
                <p className="text-xs text-slate-500">Jasa dibaca otomatis dari parameter_koperasi lalu dikirim ke Manajer</p>
              </div>
              <button onClick={() => setAjukanOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleAjukan} className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Anggota Pemohon (AKTIF) *</label>
                  <select required value={form.no_anggota} onChange={(e) => setForm({ ...form, no_anggota: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <option value="">-- Pilih Anggota Aktif --</option>
                    {members.map((m) => <option key={m.no_anggota} value={m.no_anggota}>{m.no_anggota} - {m.nama} ({m.bagian})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tanggal Pengajuan *</label>
                  <input required type="date" value={form.tgl_ajuan} onChange={(e) => setForm({ ...form, tgl_ajuan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Jumlah Pinjaman (Rp) *</label>
                  <input required type="number" min={100000} value={form.jumlah_ajuan} onChange={(e) => setForm({ ...form, jumlah_ajuan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Jangka Waktu (Bulan) *</label>
                  <input required type="number" min={1} max={36} value={form.jangka_bulan} onChange={(e) => setForm({ ...form, jangka_bulan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Gaji per Bulan Saat Ajuan (Rp) *</label>
                  <input required type="number" min={100000} value={form.gaji_saat_ajuan} onChange={(e) => setForm({ ...form, gaji_saat_ajuan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Cara Pembayaran *</label>
                  <select value={form.cara_bayar} onChange={(e) => setForm({ ...form, cara_bayar: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <option value="POTONG_GAJI">POTONG GAJI</option>
                    <option value="LANGSUNG">BAYAR LANGSUNG</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Keperluan Pinjaman *</label>
                <input required value={form.keperluan} onChange={(e) => setForm({ ...form, keperluan: e.target.value })}
                  placeholder="Contoh: Biaya Pendidikan / Renovasi Rumah"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>

              {/* Simulasi Perhitungan Otomatis */}
              {simulasi && (
                <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5"><Calculator className="w-4 h-4 text-primary" /> Hasil Analisis Kelayakan Sistem</span>
                    <StatusBadge status={simulasi.rekomendasi_sistem} />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div><span className="text-slate-500 block">Pokok / Bln</span><strong>{formatRupiah(simulasi.pokok_per_bulan)}</strong></div>
                    <div><span className="text-slate-500 block">Jasa ({simulasi.jasa_persen}%)</span><strong>{formatRupiah(simulasi.jasa_per_bulan)}</strong></div>
                    <div><span className="text-slate-500 block">Total Angsuran</span><strong>{formatRupiah(simulasi.angsuran_per_bulan)}</strong></div>
                    <div><span className="text-slate-500 block">Rasio Potongan</span><strong>{simulasi.rasio_potongan}% (maks {simulasi.maks_rasio_potongan}%)</strong></div>
                  </div>
                  <div className="pt-2 border-t border-blue-200/70 dark:border-blue-800 flex items-center justify-between gap-3">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Rekomendasi Pengurus ke Manajer:</span>
                    <select
                      value={form.rekomendasi_override || simulasi.rekomendasi_sistem}
                      onChange={(e) => setForm({ ...form, rekomendasi_override: e.target.value })}
                      className="px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-slate-800 font-bold"
                    >
                      <option value="LAYAK">LAYAK</option>
                      <option value="TIDAK_LAYAK">TIDAK_LAYAK</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Pemeriksaan Dokumen Pengajuan (dokumen_masuk)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select value={form.hasil_periksa} onChange={(e) => setForm({ ...form, hasil_periksa: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <option value="LENGKAP">LENGKAP</option>
                    <option value="SESUAI">SESUAI</option>
                    <option value="TIDAK_LENGKAP">TIDAK LENGKAP (Tolak)</option>
                  </select>
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span className="truncate">{fileLampiran ? fileLampiran.name : 'Unggah Slip Gaji / Form'}</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.pdf" className="hidden" onChange={(e) => setFileLampiran(e.target.files?.[0] || null)} />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAjukanOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-primary text-white font-semibold hover:opacity-90 disabled:opacity-60">
                  {saving ? 'Mengirim...' : 'Kirim Rekomendasi ke Manajer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Manajer: Keputusan Pinjaman */}
      {keputusanTarget && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full p-6 text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold">Keputusan Manajer Koperasi</h3>
              <button onClick={() => setKeputusanTarget(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 space-y-1">
              <p className="font-bold text-sm">{keputusanTarget.nama} ({keputusanTarget.no_anggota})</p>
              <p>Ajuan: <strong>{formatRupiah(keputusanTarget.jumlah_ajuan)}</strong> · {keputusanTarget.jangka_bulan} bulan</p>
              <p>Rekomendasi Pengurus: <StatusBadge status={keputusanTarget.rekomendasi} /> (Rasio potongan {keputusanTarget.rasio_potongan}%)</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => setKeputusanForm({ ...keputusanForm, keputusan: 'SETUJU' })}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border font-bold ${keputusanForm.keputusan === 'SETUJU' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200 dark:border-slate-700'}`}>
                <CheckCircle2 className="w-4 h-4" /> SETUJUI
              </button>
              <button type="button" onClick={() => setKeputusanForm({ ...keputusanForm, keputusan: 'TOLAK' })}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border font-bold ${keputusanForm.keputusan === 'TOLAK' ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-200 dark:border-slate-700'}`}>
                <XCircle className="w-4 h-4" /> TOLAK
              </button>
            </div>

            {keputusanForm.keputusan === 'SETUJU' && (
              <div>
                <label className="block font-semibold mb-1">Jumlah Disetujui (Rp)</label>
                <input type="number" value={keputusanForm.jumlah_disetujui}
                  onChange={(e) => setKeputusanForm({ ...keputusanForm, jumlah_disetujui: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
            )}

            <div>
              <label className="block font-semibold mb-1">Catatan Keputusan (opsional)</label>
              <textarea rows={2} value={keputusanForm.catatan_keputusan}
                onChange={(e) => setKeputusanForm({ ...keputusanForm, catatan_keputusan: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setKeputusanTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Batal</button>
              <button disabled={saving} onClick={submitKeputusan} className="px-5 py-2 rounded-xl bg-primary text-white font-semibold hover:opacity-90">
                {saving ? 'Menyimpan...' : 'Terbitkan Surat Keputusan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Pengurus: Perjanjian & Pencairan */}
      {cairTarget && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form onSubmit={submitCair} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full p-6 text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold">Perjanjian &amp; Pencairan Pinjaman</h3>
              <button type="button" onClick={() => setCairTarget(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1">
              <p className="font-bold">{cairTarget.nama} · {cairTarget.no_sk}</p>
              <p>Jumlah Disetujui: <strong>{formatRupiah(cairTarget.jumlah_disetujui)}</strong> ({cairTarget.jangka_bulan} bulan)</p>
            </div>
            <div>
              <label className="block font-semibold mb-1">Tanggal Pencairan *</label>
              <input required type="date" value={cairForm.tgl_cair} onChange={(e) => setCairForm({ ...cairForm, tgl_cair: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Pemeriksaan Surat Perjanjian Pinjaman *</label>
              <select value={cairForm.hasil_periksa} onChange={(e) => setCairForm({ ...cairForm, hasil_periksa: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                <option value="LENGKAP">LENGKAP (Ditandatangani Anggota &amp; Pengurus)</option>
                <option value="SESUAI">SESUAI</option>
                <option value="TIDAK_LENGKAP">TIDAK LENGKAP (Batalkan)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Unggah Scan Surat Perjanjian (opsional)</label>
              <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setFilePerjanjian(e.target.files?.[0] || null)} className="w-full text-[11px]" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCairTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Batal</button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
                {saving ? 'Mencairkan...' : 'Catat Pencairan & Buat Jadwal'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Output 7, 8, 9 */}
      <DocumentModal
        open={Boolean(docType && detail)}
        title={
          docType === 'REKOMENDASI'
            ? 'Output 7: Rekomendasi Pinjaman'
            : docType === 'SK'
              ? 'Output 8: Surat Keputusan Pinjaman'
              : 'Output 9: Bukti Pencairan & Jadwal Angsuran'
        }
        onClose={() => setDocType(null)}
      >
        {detail && docType === 'REKOMENDASI' && (
          <div className="max-w-2xl mx-auto p-4 text-xs">
            <KopSurat />
            <h2 className="text-center text-sm font-extrabold">REKOMENDASI PINJAMAN</h2>
            <p className="text-center text-slate-600 mb-4">No: {detail.pinjaman.no_rekomendasi}</p>
            <div className="space-y-1.5 mb-4">
              <p><strong>Nomor Anggota:</strong> {detail.pinjaman.no_anggota}</p>
              <p><strong>Nama Pemohon:</strong> {detail.pinjaman.nama}</p>
              <p><strong>Bagian:</strong> {detail.pinjaman.bagian}</p>
              <p><strong>Jumlah Diajukan:</strong> {formatRupiah(detail.pinjaman.jumlah_ajuan)}</p>
              <p><strong>Jangka Waktu:</strong> {detail.pinjaman.jangka_bulan} bulan</p>
              <p><strong>Tanggal Pengajuan:</strong> {formatDate(detail.pinjaman.tgl_ajuan)}</p>
            </div>
            <table className="w-full border-collapse border border-slate-400 mb-4">
              <thead><tr className="bg-slate-100"><th className="border border-slate-400 p-2">No</th><th className="border border-slate-400 p-2">Kriteria Kelayakan</th><th className="border border-slate-400 p-2">Hasil Analisis</th></tr></thead>
              <tbody>
                <tr><td className="border border-slate-400 p-2">1</td><td className="border border-slate-400 p-2">Status keanggotaan</td><td className="border border-slate-400 p-2">Aktif, simpanan pokok lunas</td></tr>
                <tr><td className="border border-slate-400 p-2">2</td><td className="border border-slate-400 p-2">Gaji per bulan</td><td className="border border-slate-400 p-2">{formatRupiah(detail.pinjaman.gaji_saat_ajuan)}</td></tr>
                <tr><td className="border border-slate-400 p-2">3</td><td className="border border-slate-400 p-2">Jasa pinjaman</td><td className="border border-slate-400 p-2">{detail.pinjaman.jasa_persen}% / bulan</td></tr>
                <tr><td className="border border-slate-400 p-2">4</td><td className="border border-slate-400 p-2">Rasio total potongan</td><td className="border border-slate-400 p-2">{detail.pinjaman.rasio_potongan}% dari gaji</td></tr>
              </tbody>
            </table>
            <p><strong>Rekomendasi:</strong> Pengajuan dinilai <strong>{detail.pinjaman.rekomendasi}</strong> dan diteruskan kepada Manajer Koperasi untuk diputuskan.</p>
            <div className="flex justify-between mt-12">
              <div className="text-center"><p>Dibuat oleh, Pengurus Koperasi</p><p className="mt-12 font-bold underline">{detail.pinjaman.nama_pencatat || 'Muhammad Riyad Anwari'}</p></div>
              <div className="text-center"><p>Diputuskan oleh, Manajer Koperasi</p><p className="mt-12 font-bold underline">{detail.pinjaman.nama_manajer || 'Zaky Habib Zeneti'}</p></div>
            </div>
          </div>
        )}

        {detail && docType === 'SK' && (
          <div className="max-w-2xl mx-auto p-4 text-xs">
            <KopSurat />
            <h2 className="text-center text-sm font-extrabold">SURAT KEPUTUSAN PINJAMAN</h2>
            <p className="text-center text-slate-600 mb-4">No: {detail.pinjaman.no_sk}</p>
            <div className="space-y-2 border-y border-slate-200 py-4 my-4">
              <p><strong>Nomor Anggota:</strong> {detail.pinjaman.no_anggota}</p>
              <p><strong>Nama Anggota:</strong> {detail.pinjaman.nama}</p>
              <p><strong>Keputusan Manajer:</strong> {detail.pinjaman.keputusan}</p>
              <p><strong>Tanggal Keputusan:</strong> {formatDate(detail.pinjaman.tgl_keputusan)}</p>
              <p><strong>Jumlah Disetujui:</strong> {formatRupiah(detail.pinjaman.jumlah_disetujui)}</p>
              <p><strong>Catatan:</strong> {detail.pinjaman.catatan_keputusan || '-'}</p>
            </div>
            <div className="flex justify-end mt-10">
              <div className="text-center"><p>Manajer Koperasi,</p><p className="mt-12 font-bold underline">{detail.pinjaman.nama_manajer || 'Zaky Habib Zeneti'}</p></div>
            </div>
          </div>
        )}

        {detail && docType === 'PENCAIRAN' && (
          <div className="max-w-2xl mx-auto p-4 text-xs">
            <KopSurat />
            <h2 className="text-center text-sm font-extrabold">BUKTI PENCAIRAN &amp; JADWAL ANGSURAN</h2>
            <p className="text-center text-slate-600 mb-4">No: {detail.pinjaman.no_bukti_cair} (Perjanjian: {detail.pinjaman.no_perjanjian})</p>
            <div className="space-y-1.5 mb-4">
              <p><strong>Nomor Anggota:</strong> {detail.pinjaman.no_anggota}</p>
              <p><strong>Nama Anggota:</strong> {detail.pinjaman.nama}</p>
              <p><strong>Jumlah Pinjaman Cair:</strong> {formatRupiah(detail.pinjaman.jumlah_disetujui)}</p>
              <p><strong>Tanggal Pencairan:</strong> {formatDate(detail.pinjaman.tgl_cair)}</p>
              <p><strong>Jangka Waktu:</strong> {detail.pinjaman.jangka_bulan} bulan</p>
            </div>
            <table className="w-full border-collapse border border-slate-400">
              <thead><tr className="bg-slate-100"><th className="border border-slate-400 p-2">Angsuran Ke</th><th className="border border-slate-400 p-2">Jatuh Tempo</th><th className="border border-slate-400 p-2">Pokok</th><th className="border border-slate-400 p-2">Jasa</th><th className="border border-slate-400 p-2">Total Angsuran</th></tr></thead>
              <tbody>
                {detail.jadwal.map((j: any) => (
                  <tr key={j.id_jadwal}>
                    <td className="border border-slate-400 p-1.5">{j.angsuran_ke}</td>
                    <td className="border border-slate-400 p-1.5">{formatShortDate(j.jatuh_tempo)}</td>
                    <td className="border border-slate-400 p-1.5">{formatRupiah(j.pokok)}</td>
                    <td className="border border-slate-400 p-1.5">{formatRupiah(j.jasa)}</td>
                    <td className="border border-slate-400 p-1.5 font-semibold">{formatRupiah(Number(j.pokok) + Number(j.jasa))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DocumentModal>
    </div>
  );
};
