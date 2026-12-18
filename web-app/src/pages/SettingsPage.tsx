import { useEffect, useState } from 'react';
import { musicApi } from '../api/music';
import type { MusicStats } from '../types/models';
import { apiClient } from '../api/client';
import { DashBoard } from '../components/Dashboard';

const formatDuration = (total: number) => {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${s}s` : `${s}s`;
};

export const SettingsPage = () => {
  // Il backend espone solo un toggle senza stato: si parte dal presupposto che il display sia acceso
  const [displayOn, setDisplayOn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const [stats, setStats] = useState<MusicStats | null>(null);
  const [statsError, setStatsError] = useState(false);

  useEffect(() => {
    musicApi.getStats().then(setStats).catch(() => setStatsError(true));
  }, []);

  const toggleDisplay = async () => {
    setBusy(true);
    setError(false);
    try {
      await apiClient.get('/display');
      setDisplayOn((v) => !v);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-text">
      <DashBoard />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-semibold text-text">Impostazioni</h1>
        <section className="rounded-lg border border-border bg-surface-alt p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-medium text-text">Display del Raspberry</h2>
              <p className="text-sm text-text-muted">
                Stato: {displayOn ? 'acceso' : 'spento'}
              </p>
              {error && <p className="text-sm text-red-400">Operazione non riuscita, riprova.</p>}
            </div>
            <button
              onClick={toggleDisplay}
              disabled={busy}
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-border px-4 py-1 text-sm transition-colors hover:border-accent hover:text-accent disabled:opacity-40"
            >
              {busy ? '...' : displayOn ? 'Spegni display' : 'Accendi display'}
            </button>
          </div>
        </section>
        <section className="mt-6 rounded-lg border border-border bg-surface-alt p-4">
          <h2 className="mb-4 font-medium text-text">Statistiche musicali</h2>
          {statsError ? (
            <p className="text-sm text-text-muted">Statistiche non disponibili.</p>
          ) : !stats ? (
            <p className="text-sm text-text-muted">Caricamento…</p>
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                ['Brano più ascoltato', stats.most_listened_song || '—'],
                ['Artista più ascoltato', stats.most_listened_artist || '—'],
                ['Brani ascoltati', String(stats.num_songs_listened)],
                ['Tempo totale di ascolto', formatDuration(stats.listened)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-md border border-border p-3">
                  <dt className="text-sm text-text-muted">{label}</dt>
                  <dd className="mt-1 truncate text-lg font-medium text-text" title={value}>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </main>
    </div>
  );
};
