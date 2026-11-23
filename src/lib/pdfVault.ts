import * as pdfjsLib from 'pdfjs-dist';
import type { CalendarLanguage, CalendarYear, PdfSlotKey, PdfSlotMeta } from '../types/elaan';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const DB_NAME = 'elaan_calendar_vault_v1';
const DB_VERSION = 1;
const PAGES_STORE = 'pdf_pages';
const META_STORE = 'pdf_meta';

export const BUNDLED_PRE_RENDERED_PAGES: Partial<
  Record<PdfSlotKey, { basePath: string; fileName: string; pageCount: number }>
> = {
  '2027-hi': {
    basePath: '/assets/calendar-pages/2027-hi',
    fileName: 'Elaan-Hindi-2027-Original.pdf',
    pageCount: 24,
  },
  '2027-ur': {
    basePath: '/assets/calendar-pages/2027-ur',
    fileName: 'Elaan-Urdu-2027-Original.pdf',
    pageCount: 24,
  },
};

export function makeSlotKey(year: CalendarYear, language: CalendarLanguage): PdfSlotKey {
  return `${year}-${language}`;
}

function getBundledPageUrl(slot: PdfSlotKey, pageNumber: number): string | null {
  const source = BUNDLED_PRE_RENDERED_PAGES[slot];
  if (!source || pageNumber < 1 || pageNumber > source.pageCount) return null;
  const padded = String(pageNumber).padStart(2, '0');
  return `${source.basePath}/p${padded}.jpg`;
}

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PAGES_STORE)) {
        db.createObjectStore(PAGES_STORE);
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllPdfSlotMeta(): Promise<Record<PdfSlotKey, PdfSlotMeta | null>> {
  const result: Record<PdfSlotKey, PdfSlotMeta | null> = {
    '2026-hi': null,
    '2026-ur': null,
    '2027-hi': null,
    '2027-ur': null,
  };

  try {
    const db = await openVaultDB();
    const tx = db.transaction(META_STORE, 'readonly');
    const store = tx.objectStore(META_STORE);
    const keys: PdfSlotKey[] = ['2026-hi', '2026-ur', '2027-hi', '2027-ur'];
    await Promise.all(
      keys.map(
        (key) =>
          new Promise<void>((resolve) => {
            const req = store.get(key);
            req.onsuccess = () => {
              const stored = req.result as PdfSlotMeta | undefined;
              result[key] = stored && !stored.isBundled ? stored : null;
              resolve();
            };
            req.onerror = () => resolve();
          })
      )
    );
    db.close();
  } catch {
    // IndexedDB unavailable
  }

  // Apply built-in pre-rendered original 2027 edition metadata when no custom override is stored
  (Object.keys(BUNDLED_PRE_RENDERED_PAGES) as PdfSlotKey[]).forEach((slotKey) => {
    if (!result[slotKey]) {
      const bundled = BUNDLED_PRE_RENDERED_PAGES[slotKey];
      if (bundled) {
        result[slotKey] = {
          slot: slotKey,
          fileName: bundled.fileName,
          pageCount: bundled.pageCount,
          uploadedAt: '2026-11-23T00:00:00Z',
          isBundled: true,
        };
      }
    }
  });

  return result;
}

export async function getPdfPageImage(
  slot: PdfSlotKey,
  pageNumber: number
): Promise<string | null> {
  // Check if user imported a custom PDF into this slot in IndexedDB
  try {
    const db = await openVaultDB();
    const hasCustomMeta = await new Promise<boolean>((resolve) => {
      const req = db.transaction(META_STORE, 'readonly').objectStore(META_STORE).get(slot);
      req.onsuccess = () => {
        const meta = req.result as PdfSlotMeta | undefined;
        resolve(!!meta && !meta.isBundled);
      };
      req.onerror = () => resolve(false);
    });

    if (hasCustomMeta || !BUNDLED_PRE_RENDERED_PAGES[slot]) {
      const cached = await new Promise<Blob | string | null>((resolve) => {
        const req = db
          .transaction(PAGES_STORE, 'readonly')
          .objectStore(PAGES_STORE)
          .get(`${slot}:p${pageNumber}`);
        req.onsuccess = () => resolve((req.result as Blob | string) || null);
        req.onerror = () => resolve(null);
      });
      db.close();

      if (cached) {
        if (typeof cached === 'string') return cached;
        return URL.createObjectURL(cached);
      }
    } else {
      db.close();
    }
  } catch {
    // Fallback cleanly to bundled pre-rendered image below
  }

  // Instant static image delivery for built-in 2027 Hindi & Urdu original editions
  return getBundledPageUrl(slot, pageNumber);
}

export function prefetchPdfPage(slot: PdfSlotKey, pageNumber: number): void {
  const url = getBundledPageUrl(slot, pageNumber);
  if (!url || typeof Image === 'undefined') return;
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
}

export async function clearPdfSlot(slot: PdfSlotKey): Promise<void> {
  const db = await openVaultDB();
  const tx = db.transaction([PAGES_STORE, META_STORE], 'readwrite');
  const pagesStore = tx.objectStore(PAGES_STORE);
  const metaStore = tx.objectStore(META_STORE);
  metaStore.delete(slot);
  for (let p = 1; p <= 24; p++) {
    pagesStore.delete(`${slot}:p${p}`);
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function importPdfToSlot(
  slot: PdfSlotKey,
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<PdfSlotMeta> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;

  const totalPages = Math.min(pdf.numPages, 24);
  if (totalPages === 0) {
    throw new Error('The selected PDF contains no pages.');
  }

  const renderedBlobs: Array<{ page: number; blob: Blob }> = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    onProgress?.(pageNum, totalPages);
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1.85 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas rendering context unavailable.');
    }
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    await page.render({
      canvasContext: context,
      viewport,
    }).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode calendar page.'))),
        'image/webp',
        0.9
      );
    });
    renderedBlobs.push({ page: pageNum, blob });
  }

  const meta: PdfSlotMeta = {
    slot,
    fileName: file.name,
    pageCount: totalPages,
    uploadedAt: new Date().toISOString(),
    isBundled: false,
  };

  const db = await openVaultDB();
  const tx = db.transaction([PAGES_STORE, META_STORE], 'readwrite');
  const pagesStore = tx.objectStore(PAGES_STORE);
  const metaStore = tx.objectStore(META_STORE);

  for (let p = 1; p <= 24; p++) {
    pagesStore.delete(`${slot}:p${p}`);
  }
  for (const item of renderedBlobs) {
    pagesStore.put(item.blob, `${slot}:p${item.page}`);
  }
  metaStore.put(meta, slot);

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();

  return meta;
}
