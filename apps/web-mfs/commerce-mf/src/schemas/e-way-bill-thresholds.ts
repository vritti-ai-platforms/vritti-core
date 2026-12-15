import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField } from '@vritti/quantum-ui/zod';

export interface EWayBillThresholdJurisdiction {
  id: string;
  name: string;
}

export interface EWayBillThresholdRow {
  id: string;
  jurisdiction: EWayBillThresholdJurisdiction;
  threshold: CurrencyValue;
  createdAt: string;
  updatedAt: string;
}

export type EWayBillThresholdsTableResponse = TableResponse<EWayBillThresholdRow>;

export interface EWayBillThresholdDefault {
  threshold: CurrencyValue;
}

export interface CreateEWayBillThresholdPayload {
  jurisdictionId: string;
  threshold: CurrencyValue;
}

export interface CreatedEWayBillThreshold {
  id: string;
}

export interface UpdateEWayBillThresholdPayload {
  id: string;
  threshold: CurrencyValue;
}

const thresholdField = zodCurrencyField({ required: 'Threshold is required', positive: true }).pipe(
  z.object({ currency: zodCurrencyCode(), value: z.string() }),
);

export const createEWayBillThresholdSchema = z.object({
  jurisdictionId: z.uuid('State is required'),
  threshold: thresholdField,
});

export type CreateEWayBillThresholdFormValues = z.input<typeof createEWayBillThresholdSchema>;
export type CreateEWayBillThresholdFormData = z.output<typeof createEWayBillThresholdSchema>;

export const updateEWayBillThresholdSchema = z.object({ threshold: thresholdField });

export type UpdateEWayBillThresholdFormValues = z.input<typeof updateEWayBillThresholdSchema>;
export type UpdateEWayBillThresholdFormData = z.output<typeof updateEWayBillThresholdSchema>;
