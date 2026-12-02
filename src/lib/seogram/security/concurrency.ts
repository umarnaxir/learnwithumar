import { SeoGramError } from './errors';

interface QueueEntry {
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface LimiterState {
  active: number;
  queue: QueueEntry[];
}

const limiters = new Map<string, LimiterState>();

function getState(name: string): LimiterState {
  const existing = limiters.get(name);
  if (existing) return existing;
  const state: LimiterState = { active: 0, queue: [] };
  limiters.set(name, state);
  return state;
}

export async function withConcurrency<T>(
  name: string,
  limit: number,
  task: () => Promise<T>,
  waitMs = 15_000
): Promise<T> {
  const state = getState(name);
  await new Promise<void>((resolve, reject) => {
    if (state.active < limit) {
      state.active += 1;
      resolve();
      return;
    }

    const entry: QueueEntry = {
      resolve: () => {
        clearTimeout(entry.timer);
        resolve();
      },
      reject: (error: Error) => {
        clearTimeout(entry.timer);
        reject(error);
      },
      timer: setTimeout(() => {
        const index = state.queue.indexOf(entry);
        if (index >= 0) state.queue.splice(index, 1);
        reject(
          new SeoGramError(
            'BUSY',
            'SEOGram is handling several analyses right now. Please try again shortly.',
            429,
            { retryAfterSeconds: 10 }
          )
        );
      }, waitMs),
    };
    state.queue.push(entry);
  });

  try {
    return await task();
  } finally {
    const next = state.queue.shift();
    if (next) {
      next.resolve();
    } else {
      state.active = Math.max(0, state.active - 1);
    }
  }
}
