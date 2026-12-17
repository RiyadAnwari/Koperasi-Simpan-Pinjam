import React, { useEffect, useState, useCallback } from 'react';
import { UserCog, Search, Printer, Upload, X, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../services/api';
import { formatShortDate, formatDate, todayISO } from '../utils/format';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { DemoBadge } from '../components/ui/StatusBadge';
import { Pagination } from '../components/ui/Pagination';
import { EmptyState, LoadingBlock } from '../components/ui/EmptyState';
import { DocumentModal, KopSurat } from '../components/ui/DocumentModal';

const FIELD_OPTIONS = [
  { key: 'alamat', label: 'Alamat Domisili' },
  { key: 'no_hp', label: 'Nomor HP' },
  { key: 'bagian', label: 'Bagian / Divisi' },
  { key: 'nama', label: 'Nama Lengkap' },
  { key: 'tempat_lahir', label: 'Tempat Lahir' },
  { key: 'tgl_lahir', label: 'Tanggal Lahir' },
];

export const PerubahanDataPage: React.FC = () => {
  const { showToast } = useToast();
  const { theme } = useTheme();

  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });

  const [formOpen, setFormOpen] = useState(false);
  const [members, setMembers] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    no_anggota: '',
    tanggal: todayISO(),
    nama_field: 'alamat',
    nilai_baru: '',
    alasan: '',
    dokumen_pendukung: 'Formulir Perubahan Data & KTP / Surat Keterangan',
    hasil_periksa: 'LENGKAP',
  });
  const [fileLampiran, setFileLampiran] = useState<File | null>(null);
  const [bukti, setBukti] = useState<any>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ q, page: String(page), limit: '12' });
      const res = await apiFetch<any>(`/perubahan?${qs}`);
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [q, page, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openForm = async () => {
    setFormOpen(true);
    try {
      const res = await apiFetch<any>('/anggota?limit=100');
      setMembers(res.data || []);
    } catch {
      // ignore
    }
  };

  const selectedMember = members.find((m) => m.no_anggota === form.no_anggota);
  const nilaiLama = selectedMember ? String(selectedMember[form.nama_field] || '') : '-';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (fileLampiran) fd.append('lampiran_file', fileLampiran);

      const res = await apiFetch<any>('/perubahan', { method: 'POST', body: fd });
      showToast(res.message, 'success');
      setFormOpen(false);
      setForm({ ...form, nilai_baru: '', alasan: '' });
      setFileLampiran(null);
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
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Cari anggota, no. bukti, field..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
        </div>
        <button
          onClick={openForm}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:opacity-90"
        >
          <UserCog className="w-4 h-4" /> Ajukan Perubahan Data Anggota
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingBlock />
        ) : rows.length === 0 ? (
          <EmptyState title="Belum ada riwayat perubahan data" description="Semua perubahan data anggota tercatat di tabel R7 riwayat_perubahan." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[11px]">
                    <th className={cellPad}>No. Bukti</th>
                    <th className={cellPad}>Tanggal</th>
                    <th className={cellPad}>Anggota</th>
                    <th className={cellPad}>Data Diubah</th>
                    <th className={cellPad}>Nilai Lama → Nilai Baru</th>
                    <th className={cellPad}>Alasan</th>
                    <th className={`${cellPad} text-right`}>Konfirmasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((r, i) => (
                    <tr key={r.id_ubah} className={theme.tableStriped && i % 2 === 1 ? 'bg-slate-50/50 dark:bg-slate-800/30' : ''}>
                      <td className={`${cellPad} font-mono font-semibold`}>
                        {r.no_bukti}
                        <div className="mt-0.5"><DemoBadge isDemo={r.is_demo} /></div>
                      </td>
                      <td className={cellPad}>{formatShortDate(r.tanggal)}</td>
                      <td className={cellPad}>
                        <p className="font-bold">{r.nama}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{r.no_anggota}</p>
                      </td>
                      <td className={`${cellPad} font-semibold uppercase`}>{r.nama_field}</td>
                      <td className={cellPad}>
                        <span className="line-through text-rose-600 mr-1.5">{r.nilai_lama}</span>
                        <span className="text-emerald-600 font-semibold">→ {r.nilai_baru}</span>
                      </td>
                      <td className={cellPad}>{r.alasan}</td>
                      <td className={`${cellPad} text-right`}>
                        <button
                          onClick={() => setBukti(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                        >
                          <Printer className="w-3.5 h-3.5" /> Bukti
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

      {formOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-xl w-full p-6 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold">Perubahan Data Anggota (Proses 08)</h3>
                <p className="text-xs text-slate-500">Memperbarui register anggota R1 dan menyimpan nilai lama ke R7</p>
              </div>
              <button onClick={() => setFormOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Pilih Anggota *</label>
                  <select required value={form.no_anggota} onChange={(e) => setForm({ ...form, no_anggota: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <option value="">-- Pilih Anggota --</option>
                    {members.map((m) => (
                      <option key={m.no_anggota} value={m.no_anggota}>{m.no_anggota} - {m.nama}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tanggal Berlaku *</label>
                  <input required type="date" value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Field yang Diubah *</label>
                <select value={form.nama_field} onChange={(e) => setForm({ ...form, nama_field: e.target.value, nilai_baru: '' })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                  {FIELD_OPTIONS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-500">Nilai Lama (Otomatis)</label>
                  <input disabled value={nilaiLama} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nilai Baru *</label>
                  <input
                    required
                    type={form.nama_field === 'tgl_lahir' ? 'date' : 'text'}
                    value={form.nilai_baru}
                    onChange={(e) => setForm({ ...form, nilai_baru: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Alasan Perubahan *</label>
                <input required value={form.alasan} onChange={(e) => setForm({ ...form, alasan: e.target.value })}
                  placeholder="Contoh: Pindah domisili keluarga / Mutasi divisi"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Pemeriksaan Dokumen Pendukung
                </p>
                <input required value={form.dokumen_pendukung} onChange={(e) => setForm({ ...form, dokumen_pendukung: e.target.value })}
                  placeholder="Nama/nomor dokumen pendukung"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select value={form.hasil_periksa} onChange={(e) => setForm({ ...form, hasil_periksa: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <option value="LENGKAP">LENGKAP</option>
                    <option value="SESUAI">SESUAI</option>
                    <option value="TIDAK_LENGKAP">TIDAK LENGKAP (Tolak)</option>
                  </select>
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span className="truncate">{fileLampiran ? fileLampiran.name : 'Unggah Berkas (opsional)'}</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.pdf" className="hidden" onChange={(e) => setFileLampiran(e.target.files?.[0] || null)} />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-primary text-white font-semibold hover:opacity-90 disabled:opacity-60">
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DocumentModal open={Boolean(bukti)} title={`Bukti Konfirmasi Perubahan Data (${bukti?.no_bukti || ''})`} onClose={() => setBukti(null)}>
        {bukti && (
          <div className="max-w-xl mx-auto border border-slate-300 rounded-xl p-6">
            <KopSurat />
            <h2 className="text-center text-sm font-extrabold uppercase">BUKTI KONFIRMASI PERUBAHAN DATA ANGGOTA</h2>
            <p className="text-center text-xs text-slate-600 mb-4">No: {bukti.no_bukti}</p>
            <div className="space-y-2 text-xs border-y border-slate-200 py-4 my-3">
              <div className="grid grid-cols-3"><span className="font-semibold">Nomor Anggota</span><span className="col-span-2 font-mono">: {bukti.no_anggota}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Nama Anggota</span><span className="col-span-2 font-bold">: {bukti.nama}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Tanggal Berlaku</span><span className="col-span-2">: {formatDate(bukti.tanggal)}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Data yang Diubah</span><span className="col-span-2 uppercase">: {bukti.nama_field}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Nilai Lama</span><span className="col-span-2">: {bukti.nilai_lama}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Nilai Baru</span><span className="col-span-2 font-bold">: {bukti.nilai_baru}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Alasan</span><span className="col-span-2">: {bukti.alasan}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Dokumen Pendukung</span><span className="col-span-2">: {bukti.dokumen_pendukung}</span></div>
            </div>
            <div className="flex justify-between text-xs mt-8 pt-4">
              <div className="text-center"><p>Anggota,</p><p className="mt-10 font-bold underline">{bukti.nama}</p></div>
              <div className="text-center"><p>Pengurus Koperasi,</p><p className="mt-10 font-bold underline">{bukti.pencatat || 'Muhammad Riyad Anwari'}</p></div>
            </div>
          </div>
        )}
      </DocumentModal>
    </div>
  );
};
