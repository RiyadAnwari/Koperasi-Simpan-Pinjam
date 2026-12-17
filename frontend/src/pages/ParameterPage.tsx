import React, { useEffect, useState, useCallback } from 'react';
import { Sliders, Edit3, History, Database, RotateCcw, X, AlertCircle } from 'lucide-react';
import { apiFetch, apiDownload } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingBlock } from '../components/ui/EmptyState';
import { ConfirmModal } from '../components/ui/ConfirmModal';

export const ParameterPage: React.FC = () => {
  const { showToast } = useToast();

  const [params, setParams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [nilaiBaru, setNilaiBaru] = useState('');
  const [keteranganBaru, setKeteranganBaru] = useState('');
  const [saving, setSaving] = useState(false);

  const [historyTarget, setHistoryTarget] = useState<any>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<any>('/parameter');
      setParams(res.data || []);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      const res = await apiFetch<any>(`/parameter/${editTarget.kode_parameter}`, {
        method: 'PUT',
        body: JSON.stringify({ nilai: nilaiBaru, keterangan: keteranganBaru }),
      });
      showToast(res.message, 'success');
      setEditTarget(null);
      loadData();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const res = await apiFetch<any>('/demo/reset', { method: 'POST' });
      showToast(res.message, 'success');
      setResetOpen(false);
      loadData();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleBackup = async () => {
    try {
      await apiDownload('/backup', `backup_koperasi_pt_abc_${new Date().toISOString().slice(0, 10)}.json`);
      showToast('Cadangan basis data berhasil diunduh.', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingBlock />;

  return (
    <div className="space-y-6">
      {/* Header & Aksi Manajer */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <Sliders className="w-4 h-4 text-primary" /> Pengaturan Parameter Koperasi (Khusus Manajer)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Ketentuan jasa pinjaman, simpanan pokok, simpanan wajib, dan identitas kop dibaca langsung dari tabel parameter_koperasi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Database className="w-3.5 h-3.5 text-primary" /> Cadangkan Data (Backup)
          </button>
          <button
            onClick={() => setResetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300 text-xs font-semibold hover:bg-amber-100"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Pulihkan Data Awal
          </button>
        </div>
      </div>

      {/* Catatan [Perlu konfirmasi] */}
      <div className="bg-amber-50/70 dark:bg-amber-950/20 rounded-2xl border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3 text-xs">
        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="text-slate-700 dark:text-slate-300">
          Parameter bertanda <strong>[Perlu konfirmasi]</strong> adalah nilai acuan sementara berdasarkan bagian terbuka pada dokumen laporan
          (seperti batas rasio potongan gaji dan masa berlaku KTA) yang dapat disesuaikan langsung oleh Manajer Koperasi sesuai kebijakan resmi PT ABC.
        </p>
      </div>

      {/* Tabel Parameter */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase text-[11px] border-b border-slate-200 dark:border-slate-800">
                <th className="py-3 px-4">Kode Parameter</th>
                <th className="py-3 px-4">Nilai Aktif</th>
                <th className="py-3 px-4">Keterangan</th>
                <th className="py-3 px-4">Diubah Terakhir</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {params.map((p) => (
                <tr key={p.kode_parameter}>
                  <td className="py-3.5 px-4 font-mono font-bold text-primary">
                    {p.kode_parameter}
                    {p.perlu_konfirmasi && (
                      <span className="block mt-1 w-fit px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        [Perlu konfirmasi]
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-sm">{p.nilai}</td>
                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 max-w-md">{p.keterangan}</td>
                  <td className="py-3.5 px-4 text-slate-500">
                    {p.nama_pengubah || 'Sistem'}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                    <button
                      onClick={() => setHistoryTarget(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <History className="w-3.5 h-3.5" /> Riwayat ({(p.riwayat || []).length})
                    </button>
                    <button
                      onClick={() => {
                        setEditTarget(p);
                        setNilaiBaru(p.nilai);
                        setKeteranganBaru(p.keterangan);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-white font-semibold hover:opacity-90"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Ubah
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Ubah Parameter */}
      {editTarget && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold">Ubah Parameter {editTarget.kode_parameter}</h3>
              <button type="button" onClick={() => setEditTarget(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Nilai Saat Ini</label>
              <input disabled value={editTarget.nilai} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Nilai Baru *</label>
              <input required value={nilaiBaru} onChange={(e) => setNilaiBaru(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Keterangan</label>
              <textarea rows={2} value={keteranganBaru} onChange={(e) => setKeteranganBaru(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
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

      {/* Modal Riwayat Parameter */}
      {historyTarget && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full p-6 text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold">Riwayat Perubahan: {historyTarget.kode_parameter}</h3>
              <button onClick={() => setHistoryTarget(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            {(historyTarget.riwayat || []).length === 0 ? (
              <p className="text-slate-500 py-6 text-center">Belum ada perubahan parameter yang tercatat.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {historyTarget.riwayat.map((h: any, idx: number) => (
                  <div key={idx} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                    <div className="flex justify-between font-semibold">
                      <span>{h.diubah_oleh}</span>
                      <span className="text-slate-400">{h.tanggal?.slice(0, 10)}</span>
                    </div>
                    <p className="mt-1">
                      <span className="line-through text-rose-600">{h.nilai_lama}</span> →{' '}
                      <span className="font-bold text-emerald-600">{h.nilai_baru}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={resetOpen}
        title="Pulihkan Data Awal Koperasi"
        description="Tindakan ini akan mengembalikan data awal bawaan sistem ke kondisi semula tanpa menghapus data transaksi baru yang Anda tambahkan."
        confirmLabel="Ya, Pulihkan Data Awal"
        loading={resetting}
        onConfirm={handleResetDemo}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
};
