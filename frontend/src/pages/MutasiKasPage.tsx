import React, { useEffect, useState, useCallback } from 'react';
import { Landmark, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { apiFetch } from '../services/api';
import { formatRupiah, formatShortDate } from '../utils/format';
import { useTheme } from '../contexts/ThemeContext';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { Pagination } from '../components/ui/Pagination';
import { LoadingBlock } from '../components/ui/EmptyState';

export const MutasiKasPage: React.FC = () => {
  const { theme } = useTheme();
  const [rows, setRows] = useState<any[]>([]);
  const [saldoKas, setSaldoKas] = useState(0);
  const [loading, setLoading] = useState(true);
  const [arah, setArah] = useState('');
  const [jenisSumber, setJenisSumber] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ arah, jenis_sumber: jenisSumber, page: String(page), limit: '20' });
      const res = await apiFetch<any>(`/laporan/kas?${qs}`);
      setRows(res.data);
      setSaldoKas(res.saldo_kas);
      setPagination(res.pagination);
    } finally {
      setLoading(false);
    }
  }, [arah, jenisSumber, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cellPad = theme.tableDensity === 'compact' ? 'py-2 px-3' : theme.tableDensity === 'relaxed' ? 'py-4 px-4' : 'py-3 px-4';

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <Landmark className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Saldo Kas Koperasi Saat Ini (mutasi_kas)</p>
            <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">{formatRupiah(saldoKas)}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <select value={arah} onChange={(e) => { setArah(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs">
            <option value="">Semua Arah</option>
            <option value="MASUK">MASUK</option>
            <option value="KELUAR">KELUAR</option>
          </select>
          <select value={jenisSumber} onChange={(e) => { setJenisSumber(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs">
            <option value="">Semua Sumber</option>
            <option value="SIMPANAN">SIMPANAN</option>
            <option value="ANGSURAN">ANGSURAN</option>
            <option value="PENCAIRAN">PENCAIRAN</option>
            <option value="PENARIKAN">PENARIKAN</option>
          </select>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingBlock />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[11px]">
                    <th className={cellPad}>Tanggal</th>
                    <th className={cellPad}>Arah</th>
                    <th className={cellPad}>Sumber</th>
                    <th className={cellPad}>Keterangan</th>
                    <th className={cellPad}>Jumlah</th>
                    <th className={cellPad}>Saldo Kas</th>
                    <th className={cellPad}>Pencatat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((r, i) => (
                    <tr key={r.id_kas} className={theme.tableStriped && i % 2 === 1 ? 'bg-slate-50/50 dark:bg-slate-800/30' : ''}>
                      <td className={cellPad}>{formatShortDate(r.tanggal)}</td>
                      <td className={cellPad}>
                        <span className={`inline-flex items-center gap-1 font-bold ${r.arah === 'MASUK' ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {r.arah === 'MASUK' ? <ArrowDownLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                          {r.arah}
                        </span>
                      </td>
                      <td className={cellPad}><StatusBadge status={r.jenis_sumber} /></td>
                      <td className={cellPad}>
                        <span>{r.keterangan || `${r.jenis_sumber} #${r.id_sumber}`}</span>{' '}
                        <DemoBadge isDemo={r.is_demo} />
                      </td>
                      <td className={`${cellPad} font-bold ${r.arah === 'MASUK' ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {r.arah === 'MASUK' ? '+' : '-'} {formatRupiah(r.jumlah)}
                      </td>
                      <td className={`${cellPad} font-bold`}>{formatRupiah(r.saldo_kas)}</td>
                      <td className={cellPad}>{r.pencatat || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={pagination.page} totalPages={pagination.total_pages} total={pagination.total} onPageChange={setPage} />
          </>
        )}
      </div>
    </div>
  );
};
