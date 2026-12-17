@echo off
title Koperasi Simpan Pinjam Karyawan PT ABC
cd /d "%~dp0"

echo ============================================================
echo   SISTEM INFORMASI KOPERASI SIMPAN PINJAM KARYAWAN PT ABC
echo ============================================================
echo.

where node >nul 2>&1
if %errorlevel% neq 0 (
  echo [ERROR] Node.js belum terpasang di komputer ini.
  echo Silakan unduh dan pasang Node.js LTS dari https://nodejs.org
  pause
  exit /b 1
)

if not exist "backend\.env" (
  copy "backend\.env.example" "backend\.env" >nul
)

if not exist "backend\node_modules" (
  echo [1/3] Memasang dependensi backend...
  cd backend
  call npm.cmd install
  cd ..
)

if not exist "frontend\dist\index.html" (
  echo [2/3] Memasang dependensi dan membangun frontend...
  cd frontend
  if not exist "node_modules" call npm.cmd install
  call npm.cmd run build
  cd ..
)

:: Coba nyalakan MySQL XAMPP jika ada (jika tidak ada, aplikasi otomatis pakai disk lokal)
if exist "D:\xampp\mysql\bin\mysqld.exe" (
  netstat -ano | findstr ":3306 " >nul || start "" /B "D:\xampp\mysql\bin\mysqld.exe" --defaults-file="D:\xampp\mysql\bin\my.ini"
) else if exist "C:\xampp\mysql\bin\mysqld.exe" (
  netstat -ano | findstr ":3306 " >nul || start "" /B "C:\xampp\mysql\bin\mysqld.exe" --defaults-file="C:\xampp\mysql\bin\my.ini"
)

timeout /t 2 /nobreak >nul
echo [3/3] Menjalankan server aplikasi di http://localhost:5000 ...
start "" "http://localhost:5000"
cd backend
node --max-old-space-size=256 src/server.js
pause
