const PINCODE = /^\d{6}$/;

// Returns a six-digit pincode, or null when the value is not one
export function pincodeOf(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return PINCODE.test(trimmed) ? trimmed : null;
}
