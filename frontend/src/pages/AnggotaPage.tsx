import React, { useEffect, useState, useCallback } from 'react';
import { Search, UserPlus, Eye, EyeOff, CreditCard, Trash2, Upload, X, CheckCircle2, Edit3, FileText } from 'lucide-react';
import { apiFetch } from '../services/api';
import { formatRupiah, formatDate, formatShortDate, todayISO } from '../utils/format';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { Pagination } from '../components/ui/Pagination';
import { EmptyState, LoadingBlock } from '../components/ui/EmptyState';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { DocumentModal, KopSurat } from '../components/ui/DocumentModal';

export const AnggotaPage: React.FC = () => {
  const { showToast } = useToast();
  const { theme } = useTheme();

  const [rows, setRows] = useState<any[]>([]);
  const [bagianList, setBagianList] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [bagian, setBagian] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });
  const [unmaskNik, setUnmaskNik] = useState(false);

  // Add Member modal
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    nik: '',
    nama: '',
    tempat_lahir: '',
    tgl_lahir: '',
    bagian: 'Produksi',
    alamat: '',
    no_hp: '',
    tgl_daftar: todayISO(),
    hasil_periksa: 'LENGKAP',
    lampiran: 'Formulir Pendaftaran, Fotokopi KTP, Pas Foto 3x4',
  });
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [lampiranFile, setLampiranFile] = useState<File | null>(null);

  // Detail & Edit modals
  const [detail, setDetail] = useState<any>(null);
  const [detailTab, setDetailTab] = useState<'profil' | 'simpanan' | 'perubahan' | 'dokumen'>('profil');
  const [editTarget, setEditTarget] = useState<any>(null);
  const [editField, setEditField] = useState('alamat');
  const [editValue, setEditValue] = useState('');
  const [editAlasan, setEditAlasan] = useState('');
  const [editDokumen, setEditDokumen] = useState('Formulir Perubahan Data & KTP');
  const [editFoto, setEditFoto] = useState<File | null>(null);
  const [editStatus, setEditStatus] = useState('');
  const [ktaTarget, setKtaTarget] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        q,
        bagian,
        status,
        page: String(page),
        limit: '10',
        unmask_nik: String(unmaskNik),
      });
      const res = await apiFetch<any>(`/anggota?${qs}`);
      setRows(res.data);
      setBagianList(res.bagian_list || []);
      setPagination(res.pagination);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [q, bagian, status, page, unmaskNik, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openDetail = async (noAnggota: string) => {
    try {
      const res = await apiFetch<any>(`/anggota/${noAnggota}`);
      setDetail(res);
      setDetailTab('profil');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (fotoFile) fd.append('foto', fotoFile);
      if (lampiranFile) fd.append('lampiran_file', lampiranFile);

      const res = await apiFetch<any>('/anggota', { method: 'POST', body: fd });
      showToast(res.message, 'success');
      setAddOpen(false);
      setForm({
        nik: '', nama: '', tempat_lahir: '', tgl_lahir: '', bagian: 'Produksi',
        alamat: '', no_hp: '', tgl_daftar: todayISO(), hasil_periksa: 'LENGKAP',
        lampiran: 'Formulir Pendaftaran, Fotokopi KTP, Pas Foto 3x4',
      });
      setFotoFile(null);
      setLampiranFile(null);
      loadData();
      setKtaTarget(res.data);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (r: any) => {
    setEditTarget(r);
    setEditField('alamat');
    setEditValue(r.alamat || '');
    setEditAlasan('');
    setEditDokumen('Formulir Perubahan Data & KTP');
    setEditFoto(null);
    setEditStatus(r.status);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      let changed = false;
      if (editFoto || (editStatus && editStatus !== editTarget.status)) {
        const fd = new FormData();
        if (editFoto) fd.append('foto', editFoto);
        if (editStatus && editStatus !== editTarget.status) fd.append('status', editStatus);
        await apiFetch(`/anggota/${editTarget.no_anggota}`, { method: 'PUT', body: fd });
        changed = true;
      }
      if (editValue.trim() && editValue.trim() !== String(editTarget[editField] || '')) {
        if (!editAlasan.trim()) {
          showToast('Alasan perubahan wajib diisi saat mengubah data identitas.', 'error');
          setSaving(false);
          return;
        }
        await apiFetch('/perubahan', {
          method: 'POST',
          body: JSON.stringify({
            no_anggota: editTarget.no_anggota,
            tanggal: todayISO(),
            nama_field: editField,
            nilai_baru: editValue.trim(),
            alasan: editAlasan.trim(),
            dokumen_pendukung: editDokumen,
            hasil_periksa: 'LENGKAP',
          }),
        });
        changed = true;
      }
      if (!changed) {
        showToast('Tidak ada perubahan yang dilakukan.', 'info');
      } else {
        showToast('Data anggota berhasil diperbarui.', 'success');
        setEditTarget(null);
        loadData();
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiFetch<any>(`/anggota/${deleteTarget.no_anggota}`, { method: 'DELETE' });
      showToast(res.message, 'info');
      setDeleteTarget(null);
      loadData();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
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
              type="text"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Cari no. anggota, nama, NIK..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/30"
            />
          </div>
          <select
            value={bagian}
            onChange={(e) => { setBagian(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="">Semua Bagian</option>
            {bagianList.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="">Semua Status</option>
            <option value="TERDAFTAR">TERDAFTAR</option>
            <option value="AKTIF">AKTIF</option>
            <option value="NONAKTIF">NONAKTIF</option>
          </select>
          <button
            type="button"
            onClick={() => setUnmaskNik((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            title="Perlindungan Data Pribadi (UU PDP)"
          >
            {unmaskNik ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {unmaskNik ? 'Samarkan NIK' : 'Tampilkan NIK'}
          </button>
        </div>

        <button
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold shadow-sm hover:opacity-90 shrink-0"
        >
          <UserPlus className="w-4 h-4" /> Daftar Anggota Baru
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingBlock />
        ) : rows.length === 0 ? (
          <EmptyState title="Belum ada data anggota" description="Gunakan tombol Daftar Anggota Baru untuk mencatat anggota koperasi." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[11px]">
                    <th className={cellPad}>No. Anggota</th>
                    <th className={cellPad}>Nama &amp; NIK</th>
                    <th className={cellPad}>Bagian</th>
                    <th className={cellPad}>Total Simpanan</th>
                    <th className={cellPad}>Tgl Daftar</th>
                    <th className={cellPad}>Status</th>
                    <th className={`${cellPad} text-right`}>Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((r, i) => (
                    <tr
                      key={r.no_anggota}
                      className={`${theme.tableStriped && i % 2 === 1 ? 'bg-slate-50/50 dark:bg-slate-800/30' : ''} hover:bg-blue-50/30 dark:hover:bg-slate-800/50`}
                    >
                      <td className={`${cellPad} font-mono font-bold text-primary`}>
                        {r.no_anggota}
                        <div className="mt-0.5"><DemoBadge isDemo={r.is_demo} /></div>
                      </td>
                      <td className={cellPad}>
                        <p className="font-bold text-slate-900 dark:text-white">{r.nama}</p>
                        <p className="text-[11px] text-slate-500 font-mono">NIK: {r.nik}</p>
                      </td>
                      <td className={cellPad}>{r.bagian}</td>
                      <td className={`${cellPad} font-semibold`}>{formatRupiah(r.total_simpanan)}</td>
                      <td className={cellPad}>{formatShortDate(r.tgl_daftar)}</td>
                      <td className={cellPad}><StatusBadge status={r.status} /></td>
                      <td className={`${cellPad} text-right whitespace-nowrap space-x-1.5`}>
                        <button
                          onClick={() => openDetail(r.no_anggota)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                        >
                          Detail
                        </button>
                        <button
                          onClick={() => openEdit(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          onClick={() => setKtaTarget(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium"
                        >
                          <CreditCard className="w-3.5 h-3.5" /> KTA
                        </button>
                        <button
                          onClick={() => setDeleteTarget(r)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          title="Hapus / Nonaktifkan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Modal Daftar Anggota Baru (Proses 01) */}
      {addOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-2xl w-full p-6 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold">Pendaftaran Anggota Baru (Proses 01)</h3>
                <p className="text-xs text-slate-500">Nomor anggota 8 digit terbit otomatis dengan status awal TERDAFTAR</p>
              </div>
              <button onClick={() => setAddOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold mb-1">NIK (16 digit) *</label>
                  <input required maxLength={16} value={form.nik} onChange={(e) => setForm({ ...form, nik: e.target.value })}
                    placeholder="1371xxxxxxxxxxxx" className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nama Lengkap *</label>
                  <input required value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })}
                    placeholder="Nama sesuai KTP" className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tempat Lahir *</label>
                  <input required value={form.tempat_lahir} onChange={(e) => setForm({ ...form, tempat_lahir: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tanggal Lahir *</label>
                  <input required type="date" value={form.tgl_lahir} onChange={(e) => setForm({ ...form, tgl_lahir: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Bagian / Divisi *</label>
                  <select value={form.bagian} onChange={(e) => setForm({ ...form, bagian: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <option value="Produksi">Produksi</option>
                    <option value="Keuangan">Keuangan</option>
                    <option value="Logistik">Logistik</option>
                    <option value="SDM / Personalia">SDM / Personalia</option>
                    <option value="Marketing">Marketing</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nomor HP *</label>
                  <input required value={form.no_hp} onChange={(e) => setForm({ ...form, no_hp: e.target.value })}
                    placeholder="08xxxxxxxxxx" className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tanggal Pendaftaran</label>
                  <input type="date" value={form.tgl_daftar} onChange={(e) => setForm({ ...form, tgl_daftar: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Pas Foto 3x4 (opsional)</label>
                  <input type="file" accept="image/*" onChange={(e) => setFotoFile(e.target.files?.[0] || null)} className="w-full text-[11px]" />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Alamat Domisili *</label>
                <textarea required rows={2} value={form.alamat} onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>

              {/* Pemeriksaan Dokumen Manual Pengurus (To-Be) */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3">
                <p className="font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Pemeriksaan Dokumen Formulir Pendaftaran (dokumen_masuk)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Hasil Pemeriksaan Pengurus *</label>
                    <select value={form.hasil_periksa} onChange={(e) => setForm({ ...form, hasil_periksa: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                      <option value="LENGKAP">LENGKAP (Proses sistem)</option>
                      <option value="SESUAI">SESUAI (Proses sistem)</option>
                      <option value="TIDAK_LENGKAP">TIDAK LENGKAP (Tolak &amp; kembalikan)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Unggah Berkas Pendukung (KTP/Form)</label>
                    <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 cursor-pointer hover:bg-white dark:hover:bg-slate-800">
                      <Upload className="w-3.5 h-3.5" />
                      <span className="truncate">{lampiranFile ? lampiranFile.name : 'Pilih JPG/PNG/PDF'}</span>
                      <input type="file" accept=".jpg,.jpeg,.png,.pdf" className="hidden" onChange={(e) => setLampiranFile(e.target.files?.[0] || null)} />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Daftar Lampiran Fisik</label>
                  <input value={form.lampiran} onChange={(e) => setForm({ ...form, lampiran: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-medium">Batal</button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-primary text-white font-semibold hover:opacity-90 disabled:opacity-60">
                  {saving ? 'Menyimpan...' : 'Simpan & Terbitkan KTA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Anggota */}
      {detail && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold">{detail.anggota.nama}</h3>
                  <StatusBadge status={detail.anggota.status} />
                  <DemoBadge isDemo={detail.anggota.is_demo} />
                </div>
                <p className="text-xs text-slate-500 font-mono">No. Anggota: {detail.anggota.no_anggota} · {detail.anggota.bagian}</p>
              </div>
              <button onClick={() => setDetail(null)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="px-6 pt-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-4 text-xs font-semibold">
              {[
                { id: 'profil', label: 'Profil & Saldo' },
                { id: 'simpanan', label: `Riwayat Transaksi (${detail.simpanan.length + detail.penarikan.length})` },
                { id: 'perubahan', label: `Riwayat Perubahan (${detail.riwayat_perubahan.length})` },
                { id: 'dokumen', label: `Dokumen Masuk (${(detail.dokumen_masuk || []).length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setDetailTab(t.id as any)}
                  className={`pb-2.5 border-b-2 transition-colors ${detailTab === t.id ? 'border-primary text-primary' : 'border-transparent text-slate-500'}`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto text-xs space-y-4">
              {detailTab === 'profil' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900">
                      <p className="text-slate-500">Simpanan Pokok</p>
                      <p className="text-sm font-bold mt-0.5">{formatRupiah(detail.saldo.POKOK)}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900">
                      <p className="text-slate-500">Simpanan Wajib</p>
                      <p className="text-sm font-bold mt-0.5">{formatRupiah(detail.saldo.WAJIB)}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900">
                      <p className="text-slate-500">Simpanan Sukarela</p>
                      <p className="text-sm font-bold mt-0.5">{formatRupiah(detail.saldo.SUKARELA)}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl">
                    <div><span className="text-slate-500">NIK:</span> <span className="font-mono font-semibold">{detail.anggota.nik}</span></div>
                    <div><span className="text-slate-500">No. HP:</span> <span className="font-semibold">{detail.anggota.no_hp}</span></div>
                    <div><span className="text-slate-500">TTL:</span> <span className="font-semibold">{detail.anggota.tempat_lahir}, {formatDate(detail.anggota.tgl_lahir)}</span></div>
                    <div><span className="text-slate-500">Masa Berlaku KTA:</span> <span className="font-semibold">{formatShortDate(detail.anggota.berlaku_dari)} s/d {formatShortDate(detail.anggota.berlaku_sampai)}</span></div>
                    <div className="col-span-2"><span className="text-slate-500">Alamat:</span> <span className="font-semibold">{detail.anggota.alamat}</span></div>
                  </div>
                </>
              )}

              {detailTab === 'simpanan' && (
                <div className="space-y-2">
                  {detail.simpanan.map((s: any) => (
                    <div key={`s-${s.id_simpanan}`} className="flex justify-between p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                      <div>
                        <p className="font-semibold">Setoran {s.jenis} ({s.sumber})</p>
                        <p className="text-[11px] text-slate-500">{formatShortDate(s.tanggal)} · {s.no_bukti}</p>
                      </div>
                      <span className="font-bold text-emerald-600">+ {formatRupiah(s.jumlah)}</span>
                    </div>
                  ))}
                  {detail.penarikan.map((p: any) => (
                    <div key={`p-${p.id_tarik}`} className="flex justify-between p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                      <div>
                        <p className="font-semibold">Penarikan {p.jenis}</p>
                        <p className="text-[11px] text-slate-500">{formatShortDate(p.tanggal)} · {p.no_bukti}</p>
                      </div>
                      <span className="font-bold text-rose-600">- {formatRupiah(p.jumlah)}</span>
                    </div>
                  ))}
                </div>
              )}

              {detailTab === 'perubahan' && (
                <div className="space-y-2">
                  {detail.riwayat_perubahan.length === 0 ? (
                    <p className="text-slate-500 text-center py-4">Belum ada riwayat perubahan data.</p>
                  ) : (
                    detail.riwayat_perubahan.map((r: any) => (
                      <div key={r.id_ubah} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                        <div className="flex justify-between font-bold">
                          <span>Field: {r.nama_field}</span>
                          <span className="font-mono text-slate-500">{r.no_bukti}</span>
                        </div>
                        <p>Dari <span className="line-through text-rose-600">{r.nilai_lama}</span> → <span className="text-emerald-600 font-semibold">{r.nilai_baru}</span></p>
                        <p className="text-[11px] text-slate-500">Alasan: {r.alasan} · {formatShortDate(r.tanggal)}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {detailTab === 'dokumen' && (
                <div className="space-y-2">
                  {(detail.dokumen_masuk || []).length === 0 ? (
                    <p className="text-slate-500 text-center py-4">Belum ada arsip dokumen masuk.</p>
                  ) : (
                    detail.dokumen_masuk.map((d: any) => (
                      <div key={d.id_masuk} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                        <div>
                          <p className="font-bold">{d.jenis_dokumen}</p>
                          <p className="text-[11px] text-slate-500">{d.no_dokumen || '-'} · {formatShortDate(d.tanggal)} · {d.lampiran}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge status={d.hasil_periksa} />
                          {d.file_path && (
                            <a href={d.file_path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800">
                              <FileText className="w-3.5 h-3.5" /> Berkas
                            </a>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Anggota (Foto/Status + Proses 08 Identitas) */}
      {editTarget && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <form onSubmit={handleEditSubmit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full p-6 text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold">Edit Anggota · {editTarget.nama}</h3>
                <p className="text-slate-500 font-mono">No. Anggota: {editTarget.no_anggota}</p>
              </div>
              <button type="button" onClick={() => setEditTarget(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Status Keanggotaan</label>
                <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="TERDAFTAR">TERDAFTAR</option>
                  <option value="AKTIF" disabled={!editTarget.pokok_lunas}>AKTIF</option>
                  <option value="NONAKTIF">NONAKTIF</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Perbarui Pas Foto 3x4</label>
                <input type="file" accept="image/*" onChange={(e) => setEditFoto(e.target.files?.[0] || null)} className="w-full text-[11px]" />
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3">
              <p className="font-bold">Ubah Identitas (Tercatat ke R7 riwayat_perubahan)</p>
              <div>
                <label className="block font-semibold mb-1">Field Identitas</label>
                <select value={editField} onChange={(e) => { const f = e.target.value; setEditField(f); setEditValue(String(editTarget[f] || '')); }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="alamat">Alamat Domisili</option>
                  <option value="no_hp">Nomor HP</option>
                  <option value="bagian">Bagian / Divisi</option>
                  <option value="nama">Nama Lengkap</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Nilai Baru</label>
                <input value={editValue} onChange={(e) => setEditValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Alasan Perubahan (wajib jika nilai berubah)</label>
                <input value={editAlasan} onChange={(e) => setEditAlasan(e.target.value)} placeholder="Contoh: Pindah alamat / mutasi divisi"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Batal</button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-primary text-white font-semibold hover:opacity-90">
                {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Cetak KTA (Output 1) */}
      <DocumentModal open={Boolean(ktaTarget)} title="Output 1: Kartu Tanda Anggota" onClose={() => setKtaTarget(null)}>
        {ktaTarget && (
          <div className="max-w-lg mx-auto border-2 border-[#17345e] rounded-2xl p-6 bg-slate-50/50">
            <KopSurat />
            <h2 className="text-center text-base font-extrabold tracking-wide text-[#17345e] my-3">
              KARTU TANDA ANGGOTA
            </h2>
            <div className="flex items-start justify-between gap-4 my-4">
              <div className="space-y-2 text-xs flex-1">
                <div className="grid grid-cols-3"><span className="font-bold text-[#17345e]">NOMOR ANGGOTA</span><span className="col-span-2 font-mono font-bold">: {ktaTarget.no_anggota}</span></div>
                <div className="grid grid-cols-3"><span className="font-bold text-[#17345e]">NAMA</span><span className="col-span-2 font-semibold">: {ktaTarget.nama}</span></div>
                <div className="grid grid-cols-3"><span className="font-bold text-[#17345e]">BAGIAN</span><span className="col-span-2">: {ktaTarget.bagian}</span></div>
                <div className="grid grid-cols-3"><span className="font-bold text-[#17345e]">STATUS</span><span className="col-span-2 font-semibold">: {ktaTarget.status}</span></div>
              </div>
              <div className="w-24 h-28 border-2 border-[#17345e] rounded-lg bg-white flex items-center justify-center overflow-hidden shrink-0">
                {ktaTarget.foto ? (
                  <img src={ktaTarget.foto} alt={ktaTarget.nama} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[10px] text-slate-400 text-center px-1">PAS FOTO 3x4</span>
                )}
              </div>
            </div>
            <div className="mt-4 py-2 px-3 rounded-lg bg-[#17345e]/10 text-center text-xs font-bold text-[#17345e]">
              MASA BERLAKU : {formatDate(ktaTarget.berlaku_dari)} s/d {formatDate(ktaTarget.berlaku_sampai)}
            </div>
          </div>
        )}
      </DocumentModal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus / Nonaktifkan Anggota"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin memproses penghapusan anggota ${deleteTarget.nama} (${deleteTarget.no_anggota})? Jika sudah memiliki transaksi keuangan, status akan otomatis diubah menjadi NONAKTIF demi menjaga jejak audit.`
            : ''
        }
        confirmLabel="Proses"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
