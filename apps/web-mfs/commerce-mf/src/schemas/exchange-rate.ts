import { zodNumericField } from '@vritti/quantum-ui/zod';
import { rateFitsRatio } from '@/utils/exchangeRatio';

// A rate as a form takes it: what one unit is worth, typed as a number above zero that fits as a whole-number ratio
export function exchangeRateField(required = 'Exchange rate is required') {
  return zodNumericField({ required, positive: true, nonZero: true }).refine(rateFitsRatio, 'Use fewer digits');
}
