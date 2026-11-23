import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { CalendarLanguage, CalendarYear, PdfSlotKey, PdfSlotMeta } from '../types/elaan';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const DB_NAME = 'elaan_calendar_vault_v1';
const DB_VERSION = 1;
const PAGES_STORE = 'pdf_pages';
const META_STORE = 'pdf_meta';

export const BUNDLED_PDF_SOURCES: Partial<
  Record<PdfSlotKey, { url: string; fileName: string; pageCount: number }>
> = {
  '2027-hi': {
    url: '/assets/aistudio/pdf_Hindi_b680a754.pdf',
    fileName: 'Elaan-Hindi-2027-Original.pdf',
    pageCount: 24,
  },
  '2027-ur': {
    url: '/assets/aistudio/urdu2027_7c92558b.pdf',
    fileName: 'Elaan-Urdu-2027-Original.pdf',
    pageCount: 24,
  },
};

const bundledDocPromises = new Map<string, Promise<PDFDocumentProxy>>();
const activeRenderTasks = new Map<string, Promise<Blob | null>>();

export function makeSlotKey(year: CalendarYear, language: CalendarLanguage): PdfSlotKey {
  return `${year}-${language}`;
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

async function getBundledPdfDocument(url: string): Promise<PDFDocumentProxy> {
  const existing = bundledDocPromises.get(url);
  if (existing) return existing;

  const promise = pdfjsLib
    .getDocument({
      url,
      disableAutoFetch: true,
      disableStream: false,
    })
    .promise.catch((err) => {
      bundledDocPromises.delete(url);
      throw err;
    });

  bundledDocPromises.set(url, promise);
  return promise;
}

async function renderAndCacheBundledPage(
  slot: PdfSlotKey,
  pageNumber: number
): Promise<Blob | null> {
  const source = BUNDLED_PDF_SOURCES[slot];
  if (!source || pageNumber < 1 || pageNumber > source.pageCount) return null;

  const taskKey = `${slot}:p${pageNumber}`;
  const inFlight = activeRenderTasks.get(taskKey);
  if (inFlight) return inFlight;

  const task = (async () => {
    try {
      const pdf = await getBundledPdfDocument(source.url);
      if (pageNumber > pdf.numPages) return null;

      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1.9 });
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) return null;

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);

      await page.render({
        canvasContext: context,
        viewport,
        canvas,
      }).promise;

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), 'image/webp', 0.9);
      });

      if (blob) {
        try {
          const db = await openVaultDB();
          const tx = db.transaction(PAGES_STORE, 'readwrite');
          tx.objectStore(PAGES_STORE).put(blob, `${slot}:p${pageNumber}`);
          await new Promise<void>((resolve) => {
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          });
          db.close();
        } catch {
          // Return rendered blob even if IndexedDB cache write fails
        }
      }

      return blob;
    } catch {
      return null;
    } finally {
      activeRenderTasks.delete(taskKey);
    }
  })();

  activeRenderTasks.set(taskKey, task);
  return task;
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
              result[key] = (req.result as PdfSlotMeta) || null;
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

  // Apply built-in bundled original PDF metadata when no custom override is stored
  (Object.keys(BUNDLED_PDF_SOURCES) as PdfSlotKey[]).forEach((slotKey) => {
    if (!result[slotKey]) {
      const bundled = BUNDLED_PDF_SOURCES[slotKey];
      if (bundled) {
        result[slotKey] = {
          slot: slotKey,
          fileName: bundled.fileName,
          pageCount: bundled.pageCount,
          uploadedAt: '2026-11-21T00:00:00Z',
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
  try {
    const db = await openVaultDB();
    const tx = db.transaction(PAGES_STORE, 'readonly');
    const store = tx.objectStore(PAGES_STORE);
    const cached = await new Promise<Blob | string | null>((resolve) => {
      const req = store.get(`${slot}:p${pageNumber}`);
      req.onsuccess = () => resolve((req.result as Blob | string) || null);
      req.onerror = () => resolve(null);
    });
    db.close();

    if (cached) {
      if (typeof cached === 'string') return cached;
      return URL.createObjectURL(cached);
    }
  } catch {
    // Proceed to bundled fallback if applicable
  }

  if (BUNDLED_PDF_SOURCES[slot]) {
    const blob = await renderAndCacheBundledPage(slot, pageNumber);
    if (blob) {
      return URL.createObjectURL(blob);
    }
  }

  return null;
}

export function prefetchPdfPage(slot: PdfSlotKey, pageNumber: number): void {
  if (!BUNDLED_PDF_SOURCES[slot]) return;
  void (async () => {
    try {
      const db = await openVaultDB();
      const tx = db.transaction(PAGES_STORE, 'readonly');
      const existing = await new Promise<boolean>((resolve) => {
        const req = tx.objectStore(PAGES_STORE).getKey(`${slot}:p${pageNumber}`);
        req.onsuccess = () => resolve(!!req.result);
        req.onerror = () => resolve(false);
      });
      db.close();
      if (!existing) {
        await renderAndCacheBundledPage(slot, pageNumber);
      }
    } catch {
      // Ignore background prefetch errors
    }
  })();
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
      canvas,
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
