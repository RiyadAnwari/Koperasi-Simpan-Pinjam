import React, { useEffect, useState, useCallback } from 'react';
import { ArrowUpRightFromSquare, Search, Printer, Upload, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../services/api';
import { formatRupiah, formatShortDate, formatDate, todayISO } from '../utils/format';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { Pagination } from '../components/ui/Pagination';
import { EmptyState, LoadingBlock } from '../components/ui/EmptyState';
import { DocumentModal, KopSurat } from '../components/ui/DocumentModal';
import { ConfirmModal } from '../components/ui/ConfirmModal';

export const PenarikanPage: React.FC = () => {
  const { showToast } = useToast();
  const { theme } = useTheme();

  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [jenisFilter, setJenisFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });

  const [formOpen, setFormOpen] = useState(false);
  const [members, setMembers] = useState<any[]>([]);
  const [saldoInfo, setSaldoInfo] = useState<any>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    no_anggota: '',
    jenis: 'SUKARELA',
    tanggal: todayISO(),
    jumlah: '',
    hasil_periksa: 'LENGKAP',
    lampiran: 'Kartu Anggota & Formulir Penarikan Simpanan',
  });
  const [fileLampiran, setFileLampiran] = useState<File | null>(null);
  const [bukti, setBukti] = useState<any>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ q, jenis: jenisFilter, page: String(page), limit: '12' });
      const res = await apiFetch<any>(`/penarikan?${qs}`);
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [q, jenisFilter, page, showToast]);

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

  useEffect(() => {
    if (!form.no_anggota) { setSaldoInfo(null); return; }
    apiFetch<any>(`/simpanan/saldo/${form.no_anggota}`).then(setSaldoInfo).catch(() => {});
  }, [form.no_anggota]);

  const saldoTersedia = saldoInfo ? saldoInfo.saldo[form.jenis] || 0 : 0;
  const nominalNum = Number(form.jumlah || 0);
  const melebihiSaldo = saldoInfo && nominalNum > saldoTersedia;

  const submitPenarikan = async () => {
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (fileLampiran) fd.append('lampiran_file', fileLampiran);

      const res = await apiFetch<any>('/penarikan', { method: 'POST', body: fd });
      showToast(res.message, 'success');
      setConfirmOpen(false);
      setFormOpen(false);
      setForm({ ...form, jumlah: '' });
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
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Cari nama, no. anggota, no. bukti..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
          <select
            value={jenisFilter}
            onChange={(e) => { setJenisFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="">Semua Jenis</option>
            <option value="SUKARELA">SUKARELA</option>
            <option value="WAJIB">WAJIB</option>
            <option value="POKOK">POKOK</option>
          </select>
        </div>

        <button
          onClick={openForm}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:opacity-90"
        >
          <ArrowUpRightFromSquare className="w-4 h-4" /> Catat Penarikan Simpanan
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingBlock />
        ) : rows.length === 0 ? (
          <EmptyState title="Belum ada transaksi penarikan" description="Penarikan simpanan divalidasi terhadap saldo anggota dan kas koperasi." />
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
                    <th className={cellPad}>Saldo Sebelum</th>
                    <th className={cellPad}>Jumlah Ditarik</th>
                    <th className={cellPad}>Saldo Sesudah</th>
                    <th className={`${cellPad} text-right`}>Bukti</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((r, i) => (
                    <tr key={r.id_tarik} className={theme.tableStriped && i % 2 === 1 ? 'bg-slate-50/50 dark:bg-slate-800/30' : ''}>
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
                      <td className={cellPad}>{formatRupiah(r.saldo_sebelum)}</td>
                      <td className={`${cellPad} font-bold text-rose-600`}>- {formatRupiah(r.jumlah)}</td>
                      <td className={`${cellPad} font-semibold`}>{formatRupiah(r.saldo_sesudah)}</td>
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
                <h3 className="text-base font-bold">Catat Penarikan Simpanan (Proses 07)</h3>
                <p className="text-xs text-slate-500">Penarikan tidak dapat melebihi saldo simpanan atau saldo kas</p>
              </div>
              <button onClick={() => setFormOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (melebihiSaldo) {
                  showToast('Jumlah penarikan melebihi saldo tersedia.', 'error');
                  return;
                }
                setConfirmOpen(true);
              }}
              className="mt-4 space-y-4 text-xs"
            >
              <div>
                <label className="block font-semibold mb-1">Pilih Anggota *</label>
                <select required value={form.no_anggota} onChange={(e) => setForm({ ...form, no_anggota: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="">-- Pilih Anggota --</option>
                  {members.map((m) => (
                    <option key={m.no_anggota} value={m.no_anggota}>{m.no_anggota} - {m.nama} ({m.status})</option>
                  ))}
                </select>
              </div>

              {saldoInfo && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 grid grid-cols-3 gap-2">
                  <div><p className="text-slate-500">Saldo {form.jenis}</p><p className="font-bold text-sm">{formatRupiah(saldoTersedia)}</p></div>
                  <div><p className="text-slate-500">Jumlah Tarik</p><p className="font-bold text-sm text-rose-600">{formatRupiah(nominalNum)}</p></div>
                  <div><p className="text-slate-500">Saldo Sesudah</p><p className="font-bold text-sm text-emerald-600">{formatRupiah(Math.max(0, saldoTersedia - nominalNum))}</p></div>
                </div>
              )}

              {melebihiSaldo && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Jumlah penarikan melebihi saldo {form.jenis} anggota yang tersedia!</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Jenis Simpanan *</label>
                  <select value={form.jenis} onChange={(e) => setForm({ ...form, jenis: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <option value="SUKARELA">SUKARELA</option>
                    <option value="WAJIB">WAJIB</option>
                    <option value="POKOK">POKOK</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tanggal *</label>
                  <input required type="date" value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Jumlah Penarikan *</label>
                  <input required type="number" min={1} value={form.jumlah} onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Pemeriksaan Permohonan Penarikan (dokumen_masuk)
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
                    <span className="truncate">{fileLampiran ? fileLampiran.name : 'Unggah Formulir (opsional)'}</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.pdf" className="hidden" onChange={(e) => setFileLampiran(e.target.files?.[0] || null)} />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" disabled={Boolean(melebihiSaldo)} className="px-5 py-2 rounded-xl bg-primary text-white font-semibold hover:opacity-90 disabled:opacity-50">
                  Proses Penarikan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Konfirmasi Penarikan Simpanan"
        description={`Konfirmasi pencairan penarikan simpanan ${form.jenis} sebesar ${formatRupiah(nominalNum)} untuk anggota ${saldoInfo?.anggota?.nama || form.no_anggota}? Saldo kas koperasi akan berkurang secara otomatis.`}
        confirmLabel="Ya, Cairkan Penarikan"
        loading={saving}
        onConfirm={submitPenarikan}
        onCancel={() => setConfirmOpen(false)}
      />

      <DocumentModal open={Boolean(bukti)} title={`Bukti Penarikan Simpanan (${bukti?.no_bukti || ''})`} onClose={() => setBukti(null)}>
        {bukti && (
          <div className="max-w-xl mx-auto border border-slate-300 rounded-xl p-6">
            <KopSurat />
            <h2 className="text-center text-sm font-extrabold uppercase">BUKTI PENARIKAN SIMPANAN</h2>
            <p className="text-center text-xs text-slate-600 mb-4">No: {bukti.no_bukti}</p>
            <div className="space-y-2 text-xs border-y border-slate-200 py-4 my-3">
              <div className="grid grid-cols-3"><span className="font-semibold">Nomor Anggota</span><span className="col-span-2 font-mono">: {bukti.no_anggota}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Nama Anggota</span><span className="col-span-2 font-bold">: {bukti.nama}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Tanggal Penarikan</span><span className="col-span-2">: {formatDate(bukti.tanggal)}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Jenis Simpanan</span><span className="col-span-2">: {bukti.jenis}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Saldo Sebelum</span><span className="col-span-2">: {formatRupiah(bukti.saldo_sebelum)}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Jumlah Ditarik</span><span className="col-span-2 font-bold text-sm">: {formatRupiah(bukti.jumlah)}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Saldo Sesudah</span><span className="col-span-2 font-bold">: {formatRupiah(bukti.saldo_sesudah)}</span></div>
            </div>
            <div className="flex justify-between text-xs mt-8 pt-4">
              <div className="text-center"><p>Anggota Penerima,</p><p className="mt-10 font-bold underline">{bukti.nama}</p></div>
              <div className="text-center"><p>Pengurus Koperasi,</p><p className="mt-10 font-bold underline">{bukti.pencatat || 'Muhammad Riyad Anwari'}</p></div>
            </div>
          </div>
        )}
      </DocumentModal>
    </div>
  );
};
