const SEPARATORS = /[\s\-./:,]/g;

// Drops the spaces, dashes, dots, slashes, colons and commas people type between groups (or the given separators),
// and upper-cases the rest
export function compactNumber(value: string, separators: RegExp = SEPARATORS): string {
  return value.replace(separators, '').toUpperCase();
}
