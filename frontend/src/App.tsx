import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { MainLayout } from './components/layout/MainLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPengurusPage } from './pages/DashboardPengurusPage';
import { DashboardManajerPage } from './pages/DashboardManajerPage';
import { AnggotaPage } from './pages/AnggotaPage';
import { SimpananPage } from './pages/SimpananPage';
import { PinjamanPage } from './pages/PinjamanPage';
import { AngsuranPage } from './pages/AngsuranPage';
import { PotonganGajiPage } from './pages/PotonganGajiPage';
import { PenarikanPage } from './pages/PenarikanPage';
import { PerubahanDataPage } from './pages/PerubahanDataPage';
import { MutasiKasPage } from './pages/MutasiKasPage';
import { LaporanPage } from './pages/LaporanPage';
import { ParameterPage } from './pages/ParameterPage';
import { ThemeSettingsPage } from './pages/ThemeSettingsPage';
import { LoadingBlock } from './components/ui/EmptyState';

const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  roles?: ('PENGURUS' | 'MANAJER')[];
}> = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingBlock label="Memeriksa sesi pengguna..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.peran)) {
    return <Navigate to={user.peran === 'MANAJER' ? '/manajer' : '/pengurus'} replace />;
  }
  return <>{children}</>;
};

const HomeRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingBlock />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.peran === 'MANAJER' ? '/manajer' : '/pengurus'} replace />;
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/" element={<HomeRedirect />} />

              <Route
                element={
                  <ProtectedRoute>
                    <MainLayout />
                  </ProtectedRoute>
                }
              >
                <Route
                  path="/pengurus"
                  element={
                    <ProtectedRoute roles={['PENGURUS']}>
                      <DashboardPengurusPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/manajer"
                  element={
                    <ProtectedRoute roles={['MANAJER']}>
                      <DashboardManajerPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/anggota"
                  element={
                    <ProtectedRoute roles={['PENGURUS']}>
                      <AnggotaPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/simpanan"
                  element={
                    <ProtectedRoute roles={['PENGURUS']}>
                      <SimpananPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/pinjaman"
                  element={
                    <ProtectedRoute roles={['PENGURUS', 'MANAJER']}>
                      <PinjamanPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/angsuran"
                  element={
                    <ProtectedRoute roles={['PENGURUS']}>
                      <AngsuranPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/potongan-gaji"
                  element={
                    <ProtectedRoute roles={['PENGURUS']}>
                      <PotonganGajiPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/penarikan"
                  element={
                    <ProtectedRoute roles={['PENGURUS']}>
                      <PenarikanPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/perubahan-data"
                  element={
                    <ProtectedRoute roles={['PENGURUS']}>
                      <PerubahanDataPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/kas"
                  element={
                    <ProtectedRoute roles={['PENGURUS', 'MANAJER']}>
                      <MutasiKasPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/laporan"
                  element={
                    <ProtectedRoute roles={['PENGURUS', 'MANAJER']}>
                      <LaporanPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/parameter"
                  element={
                    <ProtectedRoute roles={['MANAJER']}>
                      <ParameterPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/pengaturan-tampilan"
                  element={
                    <ProtectedRoute roles={['PENGURUS', 'MANAJER']}>
                      <ThemeSettingsPage />
                    </ProtectedRoute>
                  }
                />
              </Route>

              <Route path="*" element={<HomeRedirect />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
};

export default App;
