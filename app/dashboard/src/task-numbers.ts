export function taskNumbers(keys: Iterable<string>) {
  const sorted = [...new Set(keys)].sort((left, right) =>
    left.localeCompare(right, 'en', { numeric: true }) || (left < right ? -1 : 1));
  return new Map(sorted.map((key, index) => [key, String(index + 1)]));
}
