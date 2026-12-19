const SLOW_REQUEST_MS = 12_000;

interface Attempt<T> {
  request: (signal: AbortSignal) => Promise<T>;
  onSlow: () => void;
  onSuccess: (result: T) => void;
  onError: (error: unknown) => void;
}

// The server sends one final response, not intermediate progress events.
export function startAnalysisAttempt<T>({ request, onSlow, onSuccess, onError }: Attempt<T>) {
  const controller = new AbortController();
  const timer = setTimeout(onSlow, SLOW_REQUEST_MS);

  async function run() {
    try {
      const result = await request(controller.signal);
      if (!controller.signal.aborted) onSuccess(result);
    } catch (error) {
      if (!controller.signal.aborted) onError(error);
    } finally {
      clearTimeout(timer);
    }
  }

  void run();
  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}
