import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { CURRENCIES } from './currencies';

// "INR - Indian Rupee" → "Indian Rupee"; the code is already the headline wherever this is shown
export function currencyName(code: CurrencyCode): string {
  const option = CURRENCIES.find((entry) => entry.value === code);
  return option ? String(option.label).replace(`${code} - `, '') : code;
}
