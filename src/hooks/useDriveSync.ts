import { useState, useEffect, useCallback } from 'react';
import { clearGoogleSession, initAuth, googleSignIn, logout, getAccessToken, GoogleSdkLoadError, type GoogleUser } from '@/src/services/googleAuth';
import { syncProjectToDrive, listDriveBackups, restoreFromDrive, DriveBackupFile } from '../services/driveBackupService';
import { useToast } from './useToast';
import { useAutoBackup } from './useAutoBackup';

export function useDriveSync() {
  const { toast } = useToast();
  const { layerStatus, recordBackupResult } = useAutoBackup();
  const reauthAt = layerStatus.drive?.status === 'reauth' ? layerStatus.drive.time : null;
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [hasDriveConflict, setHasDriveConflict] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [driveBackups, setDriveBackups] = useState<DriveBackupFile[] | null>(null);
  const [isLoadingDriveBackups, setIsLoadingDriveBackups] = useState(false);
  const [isRestoringDrive, setIsRestoringDrive] = useState(false);

  useEffect(() => {
    initAuth(
      (currentUser, token) => {
        setUser(currentUser);
        setNeedsAuth(false);
      },
      () => {
        setUser(null);
        setNeedsAuth(true);
      }
    );
  }, []);

  const handleLogin = async () => {
    const clientId = localStorage.getItem('google_client_id')?.trim();
    if (!clientId) {
       toast.warning('Silakan masukkan Google Client ID terlebih dahulu.');
       return;
    }
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn(clientId);
      if (result) {
        setUser(result.user);
        setNeedsAuth(false);
      }
    } catch (err) {
      console.error('Login failed:', err);
      toast.error(err instanceof GoogleSdkLoadError ? err.message : 'Login Google gagal. Periksa Client ID lalu coba lagi.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setNeedsAuth(true);
    setDriveBackups(null);
    setHasDriveConflict(false);
  };

  const handleExpiredSession = useCallback(() => {
    clearGoogleSession();
    setNeedsAuth(true);
    setUser(null);
    setDriveBackups(null);
    setHasDriveConflict(false);
  }, []);

  useEffect(() => {
    if (reauthAt !== null) void initAuth(undefined, handleExpiredSession);
  }, [reauthAt, handleExpiredSession]);

  // Muat daftar cadangan Drive. Dipanggil otomatis saat terautentikasi (efek di
  // bawah) dan lewat tombol "Segarkan".
  const loadDriveBackups = useCallback(async () => {
    setIsLoadingDriveBackups(true);
    try {
      const files = await listDriveBackups();
      setDriveBackups(files);
    } catch (err) {
      console.error('Failed to load drive backups', err);
      if (err instanceof Error && err.message === 'TOKEN_EXPIRED') {
        handleExpiredSession();
        toast.error('Sesi Google Anda telah berakhir. Harap login ulang untuk melihat cadangan Drive.');
      } else {
        toast.error('Gagal memuat daftar cadangan dari Google Drive.');
      }
    } finally {
      setIsLoadingDriveBackups(false);
    }
  }, [toast, handleExpiredSession]);

  // Auto-muat daftar begitu sesi aktif agar Titik Pulih Drive langsung tampil.
  useEffect(() => {
    if (!needsAuth) loadDriveBackups();
  }, [needsAuth, loadDriveBackups]);

  // Melakukan pemulihan sebenarnya. Konfirmasi (destruktif) ditangani komponen lewat
  // ConfirmDialog — hook ini hanya mengeksekusi + memberi umpan balik & reload.
  const restoreDriveBackup = async (fileId: string) => {
    setIsRestoringDrive(true);
    try {
      await restoreFromDrive(fileId);
      toast.success('Pemulihan dari Google Drive berhasil! Memuat ulang…');
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      console.error('Drive restore failed', err);
      if (err instanceof Error && err.message === 'TOKEN_EXPIRED') {
        handleExpiredSession();
        toast.error('Sesi Google Anda telah berakhir. Harap login ulang untuk memulihkan.');
      } else if (err instanceof Error) {
        toast.error(err.message);
      } else {
        toast.error('Gagal memulihkan dari Google Drive. Pastikan file cadangan valid.');
      }
      setIsRestoringDrive(false);
    }
  };

  const syncDrive = async (force: boolean) => {
    if (isSyncing || needsAuth) return;
    setIsSyncing(true);
    try {
      const token = await getAccessToken();
      if (!token) {
        recordBackupResult('drive', 'reauth');
        handleExpiredSession();
        return;
      }

      const driveSuccess = await syncProjectToDrive(force, message => toast.warning(message));
      if (!driveSuccess) {
         throw new Error("DRIVE_SYNC_FAILED");
      }
      recordBackupResult('drive', 'ok');
      toast.success(force ? 'Cadangan lokal berhasil dikirim ke Google Drive.' : 'Berhasil disinkronisasi ke Google Drive!');
      loadDriveBackups();
    } catch (err) {
      console.error('Drive sync failed', err);
      if (!force && err instanceof Error && err.message === 'CONFLICT_DETECTED') {
        recordBackupResult('drive', 'error');
        setHasDriveConflict(true);
      } else if (err instanceof Error && err.message === 'TOKEN_EXPIRED') {
         toast.error('Sesi Google Anda telah berakhir. Harap login ulang untuk melanjutkan sinkronisasi.');
         recordBackupResult('drive', 'reauth');
         handleExpiredSession();
      } else {
         recordBackupResult('drive', 'error');
         toast.error(force ? 'Gagal mengirim cadangan lokal saat terjadi konflik.' : 'Gagal menyinkronkan ke Google Drive.');
      }
    } finally {
      if (force) setHasDriveConflict(false);
      setIsSyncing(false);
    }
  };

  return {
    needsAuth,
    user,
    isLoggingIn,
    isSyncing,
    handleLogin,
    handleLogout,
    triggerDriveSync: () => syncDrive(false),
    hasDriveConflict,
    confirmDriveConflict: () => {
      if (hasDriveConflict) return syncDrive(true);
    },
    cancelDriveConflict: () => {
      setHasDriveConflict(false);
      toast.info('Pengiriman dibatalkan. Untuk membuka versi Drive, gunakan Titik Pulih Google Drive.');
    },
    driveBackups,
    isLoadingDriveBackups,
    isRestoringDrive,
    loadDriveBackups,
    restoreDriveBackup
  };
}
