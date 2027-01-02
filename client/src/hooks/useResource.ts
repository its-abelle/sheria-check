import { useCallback, useEffect, useRef, useState } from "react";
export interface Resource<T> {
  data: T | undefined;
  loading: boolean;
  error: string | null;
  retry: () => void;
}
/** Loads by key, aborts stale/unmounted requests and never shows a previous key's data. */
export function useResource<T>(
  key: string | null,
  load: (signal: AbortSignal) => Promise<T>,
): Resource<T> {
  const loader = useRef(load);
  loader.current = load;
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{
    key: string | null;
    data?: T;
    loading: boolean;
    error: string | null;
  }>({ key, loading: Boolean(key), error: null });
  const retry = useCallback(
    (): void => setRevision((value: number): number => value + 1),
    [],
  );
  useEffect((): (() => void) => {
    const controller = new AbortController();
    if (!key) {
      setState({ key, loading: false, error: null });
      return (): void => controller.abort();
    }
    setState({ key, loading: true, error: null });
    loader
      .current(controller.signal)
      .then((data: T): void => {
        if (!controller.signal.aborted)
          setState({ key, data, loading: false, error: null });
      })
      .catch((error: unknown): void => {
        if (!controller.signal.aborted)
          setState({
            key,
            loading: false,
            error:
              error instanceof Error
                ? error.message
                : "Unable to load this information.",
          });
      });
    return (): void => controller.abort();
  }, [key, revision]);
  return state.key === key
    ? { data: state.data, loading: state.loading, error: state.error, retry }
    : { data: undefined, loading: Boolean(key), error: null, retry };
}
