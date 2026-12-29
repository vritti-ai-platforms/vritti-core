import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField, zodCurrencyCode } from '@vritti/quantum-ui/zod';
import type { ExchangeRatio } from '@/utils/exchangeRatio';
import { exchangeRateField } from './exchange-rate';

export interface ExchangeRateType {
  id: string;
  code: string;
  name: string;
  twoWay: boolean;
  referenceCurrencyCode: CurrencyCode | null;
  rateCount: number;
  usedByPurchasing: boolean;
  usedBySales: boolean;
  usedByInvoices: boolean;
  usedByCustoms: boolean;
}

export interface ExchangeRate extends ExchangeRatio {
  id: string;
  rateTypeId: string;
  rateTypeName: string;
  fromCurrencyCode: CurrencyCode;
  toCurrencyCode: CurrencyCode;
  validFrom: string;
  isInForce: boolean;
}

// The rate type each kind of document converts at
export interface ExchangeRateSettings {
  purchasingRateTypeId: string;
  salesRateTypeId: string;
  invoiceRateTypeId: string;
  customsRateTypeId: string;
}

export type ExchangeRatesTableResponse = TableResponse<ExchangeRate>;
export type ExchangeRateTypesTableResponse = TableResponse<ExchangeRateType>;

export type ExchangeRateTypeSelectSource = 'id' | 'name' | 'code';
export type ExchangeRateTypeSelectSort = 'name';
export interface ExchangeRateTypeSelectFields {
  twoWay: boolean;
  referenceCurrencyCode: CurrencyCode | null;
}

const rateTypeFields = {
  name: z.string({ error: 'Name is required' }).min(1, 'Name is required').max(100, 'At most 100 characters'),
  twoWay: z.boolean(),
  referenceCurrencyCode: zodCurrencyCode().optional(),
};

export const createExchangeRateTypeSchema = z.object({ code: zodCodeField({ max: 50 }), ...rateTypeFields });
export const updateExchangeRateTypeSchema = z.object(rateTypeFields);

export const createExchangeRateSchema = z
  .object({
    rateTypeId: z.uuid('Rate type is required'),
    fromCurrencyCode: zodCurrencyCode('Currency is required'),
    toCurrencyCode: zodCurrencyCode('Currency is required'),
    rate: exchangeRateField('Rate is required'),
    validFrom: z.string({ error: 'First day is required' }).min(1, 'First day is required'),
  })
  .refine((data) => data.fromCurrencyCode !== data.toCurrencyCode, {
    path: ['toCurrencyCode'],
    message: 'Pick another currency',
  });

export const updateExchangeRateSchema = z.object({ rate: exchangeRateField('Rate is required') });

export const exchangeRateSettingsSchema = z.object({
  purchasingRateTypeId: z.uuid('Rate type is required'),
  salesRateTypeId: z.uuid('Rate type is required'),
  invoiceRateTypeId: z.uuid('Rate type is required'),
  customsRateTypeId: z.uuid('Rate type is required'),
});

export type CreateExchangeRateTypeFormData = z.infer<typeof createExchangeRateTypeSchema>;
export type UpdateExchangeRateTypeFormData = z.infer<typeof updateExchangeRateTypeSchema>;
export type CreateExchangeRateFormData = z.infer<typeof createExchangeRateSchema>;
export type UpdateExchangeRateFormData = z.infer<typeof updateExchangeRateSchema>;
export type ExchangeRateSettingsFormData = z.infer<typeof exchangeRateSettingsSchema>;

export interface ExchangeRateTypePayload {
  name: string;
  twoWay: boolean;
  referenceCurrencyCode: CurrencyCode | null;
}

export interface CreateExchangeRateTypePayload extends ExchangeRateTypePayload {
  code: string;
}

export interface UpdateExchangeRateTypeVars {
  id: string;
  data: ExchangeRateTypePayload;
}

export interface CreateExchangeRatePayload extends ExchangeRatio {
  rateTypeId: string;
  fromCurrencyCode: CurrencyCode;
  toCurrencyCode: CurrencyCode;
  validFrom: string;
}

export interface UpdateExchangeRateVars {
  id: string;
  data: ExchangeRatio;
}
