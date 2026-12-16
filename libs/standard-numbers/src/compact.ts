const SEPARATORS = /[\s\-./:,]/g;

// Drops the spaces, dashes, dots, slashes, colons and commas people type between groups, and upper-cases the rest
export function compactNumber(value: string): string {
  return value.replace(SEPARATORS, '').toUpperCase();
}
