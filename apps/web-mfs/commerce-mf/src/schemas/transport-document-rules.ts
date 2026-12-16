import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField } from '@vritti/quantum-ui/zod';

export interface TransportDocumentRuleJurisdiction {
  id: string;
  name: string;
}

export interface TransportDocumentRuleRow {
  id: string;
  countryCode: string;
  // The region of the country it is for; null for the whole country
  jurisdiction: TransportDocumentRuleJurisdiction | null;
  documentName: string;
  threshold: CurrencyValue;
  createdAt: string;
  updatedAt: string;
}

export type TransportDocumentRulesTableResponse = TableResponse<TransportDocumentRuleRow>;

export interface CreateTransportDocumentRulePayload {
  countryCode: string;
  jurisdictionId?: string;
  documentName: string;
  threshold: CurrencyValue;
}

export interface CreatedTransportDocumentRule {
  id: string;
}

export interface UpdateTransportDocumentRulePayload {
  id: string;
  documentName: string;
  threshold: CurrencyValue;
}

const documentNameField = z
  .string({ error: 'Document name is required' })
  .trim()
  .min(1, 'Document name is required')
  .max(100, 'Document name must be 100 characters or less');

const thresholdField = zodCurrencyField({ required: 'Threshold is required' }).pipe(
  z.object({ currency: zodCurrencyCode(), value: z.string() }),
);

export const createTransportDocumentRuleSchema = z.object({
  countryCode: z.string({ error: 'Country is required' }).length(2, 'Country is required'),
  jurisdictionId: z.uuid().optional(),
  documentName: documentNameField,
  threshold: thresholdField,
});

export type CreateTransportDocumentRuleFormValues = z.input<typeof createTransportDocumentRuleSchema>;
export type CreateTransportDocumentRuleFormData = z.output<typeof createTransportDocumentRuleSchema>;

export const updateTransportDocumentRuleSchema = z.object({
  documentName: documentNameField,
  threshold: thresholdField,
});

export type UpdateTransportDocumentRuleFormValues = z.input<typeof updateTransportDocumentRuleSchema>;
export type UpdateTransportDocumentRuleFormData = z.output<typeof updateTransportDocumentRuleSchema>;
