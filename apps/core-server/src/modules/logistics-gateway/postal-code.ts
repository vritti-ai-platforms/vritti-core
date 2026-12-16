// Returns a postal code trimmed, or null when there is none; its format is the courier's to check
export function postalCodeOf(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}
