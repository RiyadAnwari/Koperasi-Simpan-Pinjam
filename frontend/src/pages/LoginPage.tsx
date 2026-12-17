import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, User, ShieldCheck, ListChecks, Send, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(username.trim(), password);
      showToast(`Selamat datang, ${user.nama} (${user.peran}).`, 'success');
      navigate(user.peran === 'MANAJER' ? '/manajer' : '/pengurus', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Gagal masuk ke sistem.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (u: string) => {
    setUsername(u);
    setPassword('Password123!');
    setError('');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white dark:bg-slate-950">
      {/* Left Brand Panel */}
      <div className="lg:w-1/2 bg-gradient-to-br from-[#0f2544] via-[#17345e] to-[#1e467c] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute top-1/3 -right-12 w-48 h-48 rounded-full bg-white/5 pointer-events-none" />

        <div className="flex items-center gap-3 relative z-10">
          <div className="w-11 h-11 rounded-full bg-white text-[#17345e] flex items-center justify-center font-extrabold text-sm shadow-md">
            ABC
          </div>
          <div>
            <p className="text-base font-bold leading-tight">Koperasi Simpan Pinjam Karyawan</p>
            <p className="text-xs text-blue-200">PT ABC · Padang, Sumatera Barat</p>
          </div>
        </div>

        <div className="my-10 lg:my-0 relative z-10 max-w-lg">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-blue-100 border border-white/15 mb-4">
            Subsistem Koperasi · Three-Tier Web App
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
            Sistem Informasi Koperasi Simpan Pinjam PT ABC
          </h2>
          <p className="mt-3 text-sm text-blue-100/90 leading-relaxed">
            Pencatatan simpanan pokok, wajib, dan sukarela, pengajuan &amp; persetujuan pinjaman, jadwal angsuran,
            potongan gaji, serta laporan operasional terintegrasi dalam satu basis data terpusat.
          </p>

          <div className="mt-7 space-y-3 text-sm text-blue-50">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Hak akses mengikuti peran: Pengurus atau Manajer Koperasi</span>
            </div>
            <div className="flex items-center gap-3">
              <ListChecks className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Riwayat transaksi anggota dan mutasi kas tercatat transparan</span>
            </div>
            <div className="flex items-center gap-3">
              <Send className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Pertukaran laporan potongan gaji P &amp; Q dengan Subsistem Penggajian</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-blue-200/70 relative z-10">
          Anggota koperasi tidak memiliki akun login dan dilayani melalui Pengurus Koperasi.
        </p>
      </div>

      {/* Right Login Form */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-slate-50 dark:bg-slate-950">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg p-7 sm:p-8">
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Masuk ke sistem</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Gunakan akun yang terdaftar untuk peran Pengurus atau Manajer Koperasi.
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Username <span className="font-normal text-slate-400">(atau Nama Lengkap)</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="pengurus.riyad atau manajer.zaky"
                  autoComplete="username"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#17345e]/30 focus:border-[#17345e]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  autoComplete="current-password"
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#17345e]/30 focus:border-[#17345e]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Tampilkan atau sembunyikan password"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#17345e] hover:bg-[#102544] text-white font-semibold text-sm shadow-sm transition-colors disabled:opacity-60"
            >
              {submitting ? 'Memverifikasi akun...' : 'Masuk'}
            </button>
          </form>

          {/* Akun Pengujian Awal */}
          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">
              Akun Uji Awal — Klik Kartu untuk Isi Username &amp; Password Otomatis
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo('pengurus.riyad')}
                className="text-left p-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 hover:border-[#17345e] bg-slate-50/70 dark:bg-slate-800/70 transition-colors"
              >
                <p className="text-[11px] font-bold uppercase text-primary">PENGURUS KOPERASI</p>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5">Muhammad Riyad Anwari</p>
                <div className="mt-1.5 text-[11px] font-mono bg-white dark:bg-slate-900 px-2 py-1 rounded border border-slate-200 dark:border-slate-700">
                  <div>User: <strong className="text-slate-900 dark:text-white">pengurus.riyad</strong></div>
                  <div>Pass: <strong className="text-slate-900 dark:text-white">Password123!</strong></div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('manajer.zaky')}
                className="text-left p-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 hover:border-[#17345e] bg-slate-50/70 dark:bg-slate-800/70 transition-colors"
              >
                <p className="text-[11px] font-bold uppercase text-primary">MANAJER KOPERASI</p>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5">Zaky Habib Zeneti</p>
                <div className="mt-1.5 text-[11px] font-mono bg-white dark:bg-slate-900 px-2 py-1 rounded border border-slate-200 dark:border-slate-700">
                  <div>User: <strong className="text-slate-900 dark:text-white">manajer.zaky</strong></div>
                  <div>Pass: <strong className="text-slate-900 dark:text-white">Password123!</strong></div>
                </div>
              </button>
            </div>
          </div>

          {/* Tim Pengembang Kelompok */}
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Tim Pengembang Sistem
            </p>
            <div className="grid grid-cols-1 gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span><strong>Zaky Habib Zeneti</strong> · System Architect &amp; Manajer</span>
              <span><strong>Muhammad Riyad Anwari</strong> · Lead Full-Stack &amp; Pengurus</span>
              <span><strong>Muhammad Vicky Amanullah</strong> · Backend &amp; Database</span>
              <span><strong>Rahul</strong> · Frontend &amp; UI/UX Designer</span>
              <span><strong>Heru</strong> · QA &amp; System Analyst</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
