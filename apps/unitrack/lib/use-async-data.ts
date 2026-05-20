"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface AsyncData<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Loads async data (typically from the tauri-plugin-sql layer) once on mount
 * and exposes a `reload` callback. The loader is always called fresh via a
 * ref, so callers may pass an inline closure without stale-closure bugs.
 */
export function useAsyncData<T>(loader: () => Promise<T>): AsyncData<T> {
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    setLoading(true);
    loaderRef
      .current()
      .then((result) => {
        setData(result);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, error, reload };
}
