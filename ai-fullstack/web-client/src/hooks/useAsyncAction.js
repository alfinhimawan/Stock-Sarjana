import { useCallback, useRef, useState } from 'react';

/**
 * Hook pengelolaan status async (idle | loading | success | error) sekaligus mencegah klik ganda.
 */
export function useAsyncAction(asyncFn) {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);
  const inFlightRef = useRef(false);

  const execute = useCallback(
    async (...args) => {
      if (inFlightRef.current) return null;
      inFlightRef.current = true;
      setStatus('loading');
      setError(null);

      try {
        const result = await asyncFn(...args);
        setStatus('success');
        return result;
      } catch (err) {
        setError(err);
        setStatus('error');
        throw err;
      } finally {
        inFlightRef.current = false;
      }
    },
    [asyncFn]
  );

  const reset = useCallback(() => {
    setStatus('idle');
    setError(null);
  }, []);

  return {
    execute,
    reset,
    status,
    error,
    isLoading: status === 'loading',
    isSuccess: status === 'success',
    isError: status === 'error',
  };
}
