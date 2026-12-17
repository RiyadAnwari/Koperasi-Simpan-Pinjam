export function formatRupiah(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  return 'Rp ' + Math.round(num).toLocaleString('id-ID');
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  const clean = String(iso).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return clean;
  const bulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const m = parseInt(parts[1], 10) - 1;
  return `${parts[2]} ${bulan[m] || parts[1]} ${parts[0]}`;
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  const clean = String(iso).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return clean;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export function formatPeriode(periode: string | null | undefined): string {
  if (!periode || !periode.includes('-')) return periode || '-';
  const [y, m] = periode.split('-');
  const bulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${bulan[parseInt(m, 10) - 1] || m} ${y}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function currentPeriode(): string {
  return new Date().toISOString().slice(0, 7);
}
