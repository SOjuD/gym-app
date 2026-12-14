const STORAGE_PREFIX = 'trainings:';

export function read<T>(key: string, fallback: T): T {
  try {
    const storedValue = localStorage.getItem(STORAGE_PREFIX + key);
    return JSON.parse(storedValue || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}

export function write(key: string, value: unknown) {
  localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
}
