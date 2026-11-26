import { useCallback, useMemo, useRef, useState } from 'react';

export type UploadItemStatus = 'waiting' | 'uploading' | 'uploaded' | 'failed';

export interface UploadQueueEntry {
  id: string;
  fileName: string;
}

export interface UploadQueueItem extends UploadQueueEntry {
  status: UploadItemStatus;
  error?: string;
}

export interface UploadTask<T = unknown> extends UploadQueueEntry {
  upload: () => Promise<T>;
}

export interface UploadTaskResult<T = unknown> {
  id: string;
  ok: boolean;
  result?: T;
  error?: unknown;
}

export interface UseUploadQueueResult {
  items: UploadQueueItem[];
  isRunning: boolean;
  /** Seeds the list with every pending file before any request starts. */
  begin: (entries: UploadQueueEntry[]) => void;
  markUploading: (id: string) => void;
  markUploaded: (id: string) => void;
  markFailed: (id: string, error: unknown) => void;
  /** Runs tasks sequentially, continuing after failures; resolves per-task outcomes. */
  run: <T>(tasks: UploadTask<T>[]) => Promise<UploadTaskResult<T>[]>;
  /** Re-runs a previously registered task (used by the Retry action). */
  retry: <T = unknown>(id: string) => Promise<UploadTaskResult<T> | null>;
  clear: () => void;
}

export function createUploadItemId(scope: string, file: File): string {
  return `${scope}:${file.name}:${file.lastModified}:${file.size}`;
}

export function resolveUploadErrorMessage(error: unknown): string {
  const data = (error as { data?: { detail?: string; message?: string; title?: string } } | null)?.data;
  return (
    data?.detail ||
    data?.message ||
    data?.title ||
    (error instanceof Error ? error.message : undefined) ||
    (typeof error === 'string' ? error : undefined) ||
    'The upload could not be completed. Check your connection and retry.'
  );
}

export function useUploadQueue(): UseUploadQueueResult {
  const [items, setItems] = useState<UploadQueueItem[]>([]);
  const tasksRef = useRef(new Map<string, UploadTask>());
  const runningIdsRef = useRef(new Set<string>());

  const patchItem = useCallback((id: string, patch: Partial<UploadQueueItem>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }, []);

  const begin = useCallback((entries: UploadQueueEntry[]) => {
    const seen = new Set<string>();
    const unique = entries.filter((entry) => {
      if (seen.has(entry.id)) return false;
      seen.add(entry.id);
      return true;
    });
    setItems(unique.map((entry) => ({ ...entry, status: 'waiting' })));
  }, []);

  const markUploading = useCallback(
    (id: string) => patchItem(id, { status: 'uploading', error: undefined }),
    [patchItem]
  );

  const markUploaded = useCallback(
    (id: string) => patchItem(id, { status: 'uploaded', error: undefined }),
    [patchItem]
  );

  const markFailed = useCallback(
    (id: string, error: unknown) =>
      patchItem(id, { status: 'failed', error: resolveUploadErrorMessage(error) }),
    [patchItem]
  );

  const run = useCallback(
    async <T,>(tasks: UploadTask<T>[]): Promise<UploadTaskResult<T>[]> => {
      const seen = new Set<string>();
      const unique = tasks.filter((task) => {
        if (seen.has(task.id)) return false;
        seen.add(task.id);
        return true;
      });

      tasksRef.current = new Map(unique.map((task) => [task.id, task as UploadTask]));
      setItems(unique.map((task) => ({ id: task.id, fileName: task.fileName, status: 'waiting' })));

      const results: UploadTaskResult<T>[] = [];

      for (const task of unique) {
        // Never issue a second request for the same file while one is in flight.
        if (runningIdsRef.current.has(task.id)) continue;
        runningIdsRef.current.add(task.id);
        patchItem(task.id, { status: 'uploading', error: undefined });

        try {
          const result = await task.upload();
          patchItem(task.id, { status: 'uploaded', error: undefined });
          results.push({ id: task.id, ok: true, result });
        } catch (error) {
          patchItem(task.id, { status: 'failed', error: resolveUploadErrorMessage(error) });
          results.push({ id: task.id, ok: false, error });
        } finally {
          runningIdsRef.current.delete(task.id);
        }
      }

      return results;
    },
    [patchItem]
  );

  const retry = useCallback(
    async <T = unknown>(id: string): Promise<UploadTaskResult<T> | null> => {
      const task = tasksRef.current.get(id);
      if (!task || runningIdsRef.current.has(id)) return null;

      runningIdsRef.current.add(id);
      patchItem(id, { status: 'uploading', error: undefined });

      try {
        const result = (await task.upload()) as T;
        patchItem(id, { status: 'uploaded', error: undefined });
        return { id, ok: true, result };
      } catch (error) {
        patchItem(id, { status: 'failed', error: resolveUploadErrorMessage(error) });
        return { id, ok: false, error };
      } finally {
        runningIdsRef.current.delete(id);
      }
    },
    [patchItem]
  );

  const clear = useCallback(() => {
    tasksRef.current.clear();
    runningIdsRef.current.clear();
    setItems([]);
  }, []);

  const isRunning = useMemo(
    () => items.some((item) => item.status === 'uploading'),
    [items]
  );

  return {
    items,
    isRunning,
    begin,
    markUploading,
    markUploaded,
    markFailed,
    run,
    retry,
    clear,
  };
}
