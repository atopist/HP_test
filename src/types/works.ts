export interface ArtworkItem {
  id: string;
  title: string;
  imageDataUrl: string;
  dimensions: string; // 크기
  medium: string; // 재료
  year: string; // 제작년도
  description: string; // 작품설명
}

export interface WorkSeries {
  id: string;
  title: string;
  subtitle: string; // 영문명 또는 제작기간 (선택)
  coverImageDataUrl: string; // 대표이미지
  description: string; // 시리즈 설명글
  artworks: ArtworkItem[];
}

export interface ArtistWorksData {
  series: WorkSeries[];
  updatedAt: string | null;
}

const DB_NAME = 'leetaeyong_portfolio_works_db';
const DB_VERSION = 1;
const STORE_NAME = 'works_store';
const RECORD_KEY = 'artist_works_v1';
const FALLBACK_STORAGE_KEY = 'leetaeyong_portfolio_works_fallback_v1';

export function createWorksId(prefix = 'wk'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyWorksData(): ArtistWorksData {
  return {
    series: [],
    updatedAt: null,
  };
}

function sanitizeWorksData(raw: unknown): ArtistWorksData {
  if (!raw || typeof raw !== 'object') return createEmptyWorksData();
  const obj = raw as Partial<ArtistWorksData>;
  const series: WorkSeries[] = Array.isArray(obj.series)
    ? obj.series
        .filter((s): s is WorkSeries => Boolean(s && typeof s === 'object'))
        .map((s) => ({
          id: typeof s.id === 'string' ? s.id : createWorksId('series'),
          title: typeof s.title === 'string' ? s.title : '',
          subtitle: typeof s.subtitle === 'string' ? s.subtitle : '',
          coverImageDataUrl:
            typeof s.coverImageDataUrl === 'string' ? s.coverImageDataUrl : '',
          description: typeof s.description === 'string' ? s.description : '',
          artworks: Array.isArray(s.artworks)
            ? s.artworks
                .filter((a): a is ArtworkItem => Boolean(a && typeof a === 'object'))
                .map((a) => ({
                  id: typeof a.id === 'string' ? a.id : createWorksId('art'),
                  title: typeof a.title === 'string' ? a.title : '',
                  imageDataUrl:
                    typeof a.imageDataUrl === 'string' ? a.imageDataUrl : '',
                  dimensions: typeof a.dimensions === 'string' ? a.dimensions : '',
                  medium: typeof a.medium === 'string' ? a.medium : '',
                  year: typeof a.year === 'string' ? a.year : '',
                  description:
                    typeof a.description === 'string' ? a.description : '',
                }))
            : [],
        }))
    : [];

  return {
    series,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : null,
  };
}

function openWorksDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('DB open failed'));
  });
}

export async function loadWorksData(): Promise<ArtistWorksData> {
  try {
    const db = await openWorksDb();
    const record = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (record) {
      return sanitizeWorksData(record);
    }
  } catch {
    // Fall back to localStorage below
  }

  try {
    const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (raw) {
      return sanitizeWorksData(JSON.parse(raw));
    }
  } catch {
    // Ignore storage read errors
  }

  return createEmptyWorksData();
}

export async function saveWorksData(data: ArtistWorksData): Promise<void> {
  try {
    const db = await openWorksDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(data, RECORD_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
    return;
  } catch {
    // Fall back to localStorage if IndexedDB is unavailable
  }

  try {
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota overflow cleanly
  }
}

/**
 * Optimizes an uploaded image file to exhibition web resolution (max 1600px)
 * so high-resolution artwork photos render sharply in fullscreen lightbox
 * while storing reliably in IndexedDB.
 */
export function processImageFile(file: File, maxEdge = 1600): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('이미지 파일만 업로드할 수 있습니다.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('이미지 데이터를 읽지 못했습니다.'));
        return;
      }

      const img = new Image();
      img.onload = () => {
        const { naturalWidth: w, naturalHeight: h } = img;
        if (!w || !h) {
          resolve(src);
          return;
        }

        const scale = Math.min(1, maxEdge / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Preserve transparency for PNG/WebP if small, otherwise use crisp high-quality JPEG
        const outputMime =
          file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
        try {
          const dataUrl = canvas.toDataURL(outputMime, 0.88);
          resolve(dataUrl);
        } catch {
          resolve(src);
        }
      };
      img.onerror = () => reject(new Error('이미지를 불러올 수 없습니다.'));
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
