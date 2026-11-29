import { API_BASE_URL } from './config';

// Cache persistente dei brani sul dispositivo (Cache API), con espulsione dei meno recenti.
const CACHE_NAME = 'agora-songs-v1';
const INDEX_KEY = 'agora.songCache';
export const MAX_SONGS = 100;

export const streamUrl = (songId: string) => `${API_BASE_URL}/songs/${encodeURIComponent(songId)}/stream`;

const supported = typeof caches !== 'undefined';

const readIndex = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(INDEX_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
};
const writeIndex = (index: Record<string, number>) => {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  } catch {
    // storage pieno o non disponibile: la cache funziona comunque
  }
};

export const songCache = {
  /** Restituisce il brano salvato, se presente. */
  get: async (songId: string): Promise<Blob | null> => {
    if (!supported) return null;
    try {
      const cache = await caches.open(CACHE_NAME);
      const hit = await cache.match(streamUrl(songId));
      if (!hit) return null;
      const index = readIndex();
      index[songId] = Date.now();
      writeIndex(index);
      return await hit.blob();
    } catch {
      return null;
    }
  },

  /** Indica se il brano è già salvato (senza leggerlo) e lo segna come recente, così non viene espulso. */
  has: async (songId: string): Promise<boolean> => {
    if (!supported) return false;
    try {
      const cache = await caches.open(CACHE_NAME);
      if (!(await cache.match(streamUrl(songId)))) return false;
      const index = readIndex();
      index[songId] = Date.now();
      writeIndex(index);
      return true;
    } catch {
      return false;
    }
  },

  /** Salva la risposta e toglie i brani più vecchi oltre il limite. */
  put: async (songId: string, response: Response): Promise<void> => {
    if (!supported || !response.ok || response.status !== 200) return;
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(streamUrl(songId), response);
      const index = readIndex();
      index[songId] = Date.now();
      const stale = Object.entries(index)
        .sort((a, b) => b[1] - a[1])
        .slice(MAX_SONGS)
        .map(([id]) => id);
      for (const id of stale) {
        await cache.delete(streamUrl(id));
        delete index[id];
      }
      writeIndex(index);
    } catch {
      // quota esaurita o cache non scrivibile: il brano sarà in streaming
    }
  },

  remove: async (songId: string): Promise<void> => {
    if (!supported) return;
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.delete(streamUrl(songId));
      const index = readIndex();
      delete index[songId];
      writeIndex(index);
    } catch {
      // niente da rimuovere
    }
  },
};
