import React, { useEffect, useState, useCallback } from 'react';
import { CalendarCheck, Printer, CreditCard, X, CheckCircle2, Upload } from 'lucide-react';
import { apiFetch } from '../services/api';
import { formatRupiah, formatShortDate, formatDate, todayISO } from '../utils/format';
import { useToast } from '../contexts/ToastContext';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { EmptyState, LoadingBlock } from '../components/ui/EmptyState';
import { DocumentModal, KopSurat } from '../components/ui/DocumentModal';

export const AngsuranPage: React.FC = () => {
  const { showToast } = useToast();

  const [loans, setLoans] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loanData, setLoanData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [bayarRow, setBayarRow] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    tgl_bayar: todayISO(),
    jumlah: '',
    hasil_periksa: 'SESUAI',
    lampiran: 'Bukti Pembayaran Angsuran Langsung',
  });
  const [fileLampiran, setFileLampiran] = useState<File | null>(null);
  const [kuitansi, setKuitansi] = useState<any>(null);
  const [printJadwalOpen, setPrintJadwalOpen] = useState(false);

  const loadLoans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<any>('/angsuran/pinjaman');
      setLoans(res.data || []);
      if (res.data?.length > 0 && !selectedId) {
        setSelectedId(res.data[0].id_pinjaman);
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedId, showToast]);

  const loadJadwal = useCallback(async (id: number) => {
    try {
      const res = await apiFetch<any>(`/angsuran/jadwal/${id}`);
      setLoanData(res);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadLoans();
  }, [loadLoans]);

  useEffect(() => {
    if (selectedId) loadJadwal(selectedId);
  }, [selectedId, loadJadwal]);

  const handleBayar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bayarRow) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('id_jadwal', String(bayarRow.id_jadwal));
      fd.append('tgl_bayar', form.tgl_bayar);
      fd.append('jumlah', form.jumlah);
      fd.append('hasil_periksa', form.hasil_periksa);
      fd.append('lampiran', form.lampiran);
      if (fileLampiran) fd.append('lampiran_file', fileLampiran);

      const res = await apiFetch<any>('/angsuran/bayar', { method: 'POST', body: fd });
      showToast(res.message, 'success');
      setBayarRow(null);
      setFileLampiran(null);
      if (selectedId) loadJadwal(selectedId);
      loadLoans();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingBlock />;

  return (
    <div className="space-y-5">
      {/* Pemilih Pinjaman */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1 max-w-lg">
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Pilih Pinjaman Anggota</label>
          <select
            value={selectedId || ''}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
          >
            {loans.map((l) => (
              <option key={l.id_pinjaman} value={l.id_pinjaman}>
                {l.no_anggota} - {l.nama} ({l.no_perjanjian || `#${l.id_pinjaman}`}) · {l.status} · Sisa {formatRupiah(l.sisa_pinjaman)}
              </option>
            ))}
          </select>
        </div>
        {loanData && (
          <button
            onClick={() => setPrintJadwalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Printer className="w-4 h-4" /> Cetak Jadwal Angsuran
          </button>
        )}
      </div>

      {!loanData ? (
        <EmptyState icon={CalendarCheck} title="Belum ada pinjaman yang dicairkan" description="Jadwal angsuran terbentuk otomatis ketika pinjaman dicairkan." />
      ) : (
        <>
          {/* Info Ringkas Pinjaman */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-xs text-slate-500">Pemohon</p>
              <p className="text-sm font-bold mt-1 flex items-center gap-1.5">
                {loanData.pinjaman.nama} <DemoBadge isDemo={loanData.pinjaman.is_demo} />
              </p>
              <p className="text-[11px] text-slate-400 font-mono">{loanData.pinjaman.no_perjanjian}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-xs text-slate-500">Jumlah Disetujui</p>
              <p className="text-sm font-bold mt-1">{formatRupiah(loanData.pinjaman.jumlah_disetujui)}</p>
              <p className="text-[11px] text-slate-400">{loanData.pinjaman.jangka_bulan} bulan · {loanData.pinjaman.cara_bayar}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-xs text-slate-500">Sisa Pinjaman</p>
              <p className="text-sm font-bold mt-1 text-amber-600">{formatRupiah(loanData.pinjaman.sisa_pinjaman)}</p>
              <p className="text-[11px] text-slate-400">Pokok + jasa tersisa</p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-xs text-slate-500">Status Pinjaman</p>
              <div className="mt-1.5"><StatusBadge status={loanData.pinjaman.status} /></div>
            </div>
          </div>

          {/* Jadwal Angsuran */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold">Jadwal Angsuran Otomatis</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase text-[11px]">
                    <th className="py-3 px-4">Angsuran Ke</th>
                    <th className="py-3 px-4">Jatuh Tempo</th>
                    <th className="py-3 px-4">Pokok</th>
                    <th className="py-3 px-4">Jasa</th>
                    <th className="py-3 px-4">Total Tagihan</th>
                    <th className="py-3 px-4">Sudah Dibayar</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loanData.jadwal.map((j: any) => (
                    <tr key={j.id_jadwal}>
                      <td className="py-3 px-4 font-bold">Ke-{j.angsuran_ke}</td>
                      <td className="py-3 px-4">{formatShortDate(j.jatuh_tempo)}</td>
                      <td className="py-3 px-4">{formatRupiah(j.pokok)}</td>
                      <td className="py-3 px-4">{formatRupiah(j.jasa)}</td>
                      <td className="py-3 px-4 font-bold">{formatRupiah(j.total_angsuran)}</td>
                      <td className="py-3 px-4 text-emerald-600 font-semibold">{formatRupiah(j.sudah_dibayar)}</td>
                      <td className="py-3 px-4"><StatusBadge status={j.status} /></td>
                      <td className="py-3 px-4 text-right">
                        {j.status === 'BELUM' && (
                          <button
                            onClick={() => {
                              setBayarRow(j);
                              setForm({
                                tgl_bayar: todayISO(),
                                jumlah: String(j.sisa_tagihan_baris),
                                hasil_periksa: 'SESUAI',
                                lampiran: 'Bukti Pembayaran Angsuran Langsung',
                              });
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-white font-semibold hover:opacity-90"
                          >
                            <CreditCard className="w-3.5 h-3.5" /> Bayar Langsung
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Riwayat Pembayaran */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold">Riwayat Pembayaran Angsuran ({loanData.pembayaran.length})</h3>
            </div>
            {loanData.pembayaran.length === 0 ? (
              <p className="text-xs text-slate-500 p-6 text-center">Belum ada pembayaran angsuran tercatat.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase text-[11px]">
                      <th className="py-3 px-4">No. Kuitansi / BPC</th>
                      <th className="py-3 px-4">Tgl Bayar</th>
                      <th className="py-3 px-4">Angsuran Ke</th>
                      <th className="py-3 px-4">Sumber</th>
                      <th className="py-3 px-4">Jumlah Dibayar</th>
                      <th className="py-3 px-4">Sisa Pinjaman</th>
                      <th className="py-3 px-4 text-right">Bukti</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loanData.pembayaran.map((b: any) => (
                      <tr key={b.id_bayar}>
                        <td className="py-3 px-4 font-mono font-semibold">{b.no_kuitansi}</td>
                        <td className="py-3 px-4">{formatShortDate(b.tgl_bayar)}</td>
                        <td className="py-3 px-4 font-bold">Ke-{b.angsuran_ke}</td>
                        <td className="py-3 px-4"><StatusBadge status={b.sumber} /></td>
                        <td className="py-3 px-4 font-bold text-emerald-600">{formatRupiah(b.jumlah)}</td>
                        <td className="py-3 px-4 font-semibold">{formatRupiah(b.sisa_sesudah)}</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => setKuitansi({ ...b, pinjaman: loanData.pinjaman })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Printer className="w-3.5 h-3.5" /> Bukti
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Modal Pembayaran Langsung */}
      {bayarRow && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form onSubmit={handleBayar} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full p-6 text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold">Catat Pembayaran Angsuran Ke-{bayarRow.angsuran_ke}</h3>
                <p className="text-slate-500">Sisa tagihan baris ini: {formatRupiah(bayarRow.sisa_tagihan_baris)}</p>
              </div>
              <button type="button" onClick={() => setBayarRow(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Tanggal Bayar *</label>
                <input required type="date" value={form.tgl_bayar} onChange={(e) => setForm({ ...form, tgl_bayar: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Jumlah Bayar (Maks {formatRupiah(bayarRow.sisa_tagihan_baris)}) *</label>
                <input required type="number" min={1} max={bayarRow.sisa_tagihan_baris} value={form.jumlah}
                  onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <p className="font-bold flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> Pemeriksaan Bukti Pembayaran (Input 8)</p>
              <div className="grid grid-cols-2 gap-3">
                <select value={form.hasil_periksa} onChange={(e) => setForm({ ...form, hasil_periksa: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="SESUAI">SESUAI</option>
                  <option value="LENGKAP">LENGKAP</option>
                  <option value="TIDAK_SESUAI">TIDAK SESUAI (Tolak)</option>
                </select>
                <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span className="truncate">{fileLampiran ? fileLampiran.name : 'Unggah Bukti'}</span>
                  <input type="file" accept=".jpg,.jpeg,.png,.pdf" className="hidden" onChange={(e) => setFileLampiran(e.target.files?.[0] || null)} />
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setBayarRow(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Batal</button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-primary text-white font-semibold hover:opacity-90">
                {saving ? 'Menyimpan...' : 'Simpan Pembayaran'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Print Bukti Pembayaran */}
      <DocumentModal open={Boolean(kuitansi)} title={`Bukti Pembayaran Angsuran (${kuitansi?.no_kuitansi || ''})`} onClose={() => setKuitansi(null)}>
        {kuitansi && (
          <div className="max-w-xl mx-auto border border-slate-300 rounded-xl p-6 text-xs">
            <KopSurat />
            <h2 className="text-center text-sm font-extrabold uppercase">
              {kuitansi.sumber === 'POTONG_GAJI' ? 'BUKTI POTONGAN CICILAN PINJAMAN' : 'KUITANSI PEMBAYARAN ANGSURAN'}
            </h2>
            <p className="text-center text-slate-600 mb-4">No: {kuitansi.no_kuitansi}</p>
            <div className="space-y-2 border-y border-slate-200 py-4 my-3">
              <div className="grid grid-cols-3"><span className="font-semibold">Nomor Anggota</span><span className="col-span-2 font-mono">: {kuitansi.pinjaman.no_anggota}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Nama Anggota</span><span className="col-span-2 font-bold">: {kuitansi.pinjaman.nama}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Angsuran Ke</span><span className="col-span-2">: {kuitansi.angsuran_ke} dari {kuitansi.pinjaman.jangka_bulan}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Tanggal Bayar</span><span className="col-span-2">: {formatDate(kuitansi.tgl_bayar)}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Sumber Pembayaran</span><span className="col-span-2">: {kuitansi.sumber}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Jumlah Dibayar</span><span className="col-span-2 font-bold text-sm">: {formatRupiah(kuitansi.jumlah)}</span></div>
              <div className="grid grid-cols-3"><span className="font-semibold">Sisa Pinjaman</span><span className="col-span-2 font-bold">: {formatRupiah(kuitansi.sisa_sesudah)}</span></div>
            </div>
            <div className="flex justify-end mt-8 pt-4">
              <div className="text-center"><p>Pengurus Koperasi,</p><p className="mt-10 font-bold underline">{kuitansi.pencatat || 'Muhammad Riyad Anwari'}</p></div>
            </div>
          </div>
        )}
      </DocumentModal>

      <DocumentModal open={printJadwalOpen} title="Jadwal Angsuran Pinjaman" onClose={() => setPrintJadwalOpen(false)}>
        {loanData && (
          <div className="max-w-2xl mx-auto p-4 text-xs">
            <KopSurat />
            <h2 className="text-center text-sm font-extrabold mb-3">JADWAL ANGSURAN PINJAMAN</h2>
            <p><strong>Anggota:</strong> {loanData.pinjaman.no_anggota} - {loanData.pinjaman.nama}</p>
            <p className="mb-3"><strong>Perjanjian:</strong> {loanData.pinjaman.no_perjanjian} · <strong>Sisa Pinjaman:</strong> {formatRupiah(loanData.pinjaman.sisa_pinjaman)}</p>
            <table className="w-full border-collapse border border-slate-400">
              <thead><tr className="bg-slate-100"><th className="border border-slate-400 p-2">Ke</th><th className="border border-slate-400 p-2">Jatuh Tempo</th><th className="border border-slate-400 p-2">Pokok</th><th className="border border-slate-400 p-2">Jasa</th><th className="border border-slate-400 p-2">Total</th><th className="border border-slate-400 p-2">Status</th></tr></thead>
              <tbody>
                {loanData.jadwal.map((j: any) => (
                  <tr key={j.id_jadwal}>
                    <td className="border border-slate-400 p-1.5">{j.angsuran_ke}</td>
                    <td className="border border-slate-400 p-1.5">{formatShortDate(j.jatuh_tempo)}</td>
                    <td className="border border-slate-400 p-1.5">{formatRupiah(j.pokok)}</td>
                    <td className="border border-slate-400 p-1.5">{formatRupiah(j.jasa)}</td>
                    <td className="border border-slate-400 p-1.5">{formatRupiah(j.total_angsuran)}</td>
                    <td className="border border-slate-400 p-1.5">{j.status}</td>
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
