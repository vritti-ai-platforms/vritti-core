import type { ExchangeRateSettings, ExchangeRateType } from '@/db/schema';
import type { ExchangeRateRow, ExchangeRateTypeRow } from '../../repositories/exchange-rates.repository';

export class ExchangeRateTypeDto {
  id: string;
  code: string;
  name: string;
  twoWay: boolean;
  referenceCurrencyCode: string | null;
  rateCount: number;
  // What it is the rate type of: purchasing, sales, invoices, or none
  usedByPurchasing: boolean;
  usedBySales: boolean;
  usedByInvoices: boolean;

  static from(row: ExchangeRateTypeRow): ExchangeRateTypeDto {
    const dto = new ExchangeRateTypeDto();
    dto.id = row.id;
    dto.code = row.code;
    dto.name = row.name;
    dto.twoWay = row.twoWay;
    dto.referenceCurrencyCode = row.referenceCurrencyCode;
    dto.rateCount = row.rateCount;
    dto.usedByPurchasing = row.usedByPurchasing;
    dto.usedBySales = row.usedBySales;
    dto.usedByInvoices = row.usedByInvoices;
    return dto;
  }
}

export class ExchangeRateDto {
  id: string;
  rateTypeId: string;
  rateTypeName: string;
  fromCurrencyCode: string;
  toCurrencyCode: string;
  fromUnits: number;
  toUnits: number;
  validFrom: string;
  // Whether it is the rate of its type and pair that applies today
  isInForce: boolean;

  static from(row: ExchangeRateRow): ExchangeRateDto {
    const dto = new ExchangeRateDto();
    dto.id = row.id;
    dto.rateTypeId = row.rateTypeId;
    dto.rateTypeName = row.rateTypeName;
    dto.fromCurrencyCode = row.fromCurrencyCode;
    dto.toCurrencyCode = row.toCurrencyCode;
    dto.fromUnits = row.fromUnits;
    dto.toUnits = row.toUnits;
    dto.validFrom = row.validFrom;
    dto.isInForce = row.isInForce;
    return dto;
  }
}

// The rate type each kind of document converts at; null until the organization has a rate type
export class ExchangeRateSettingsDto {
  purchasingRateTypeId: string;
  salesRateTypeId: string;
  invoiceRateTypeId: string;

  static from(settings: ExchangeRateSettings): ExchangeRateSettingsDto {
    const dto = new ExchangeRateSettingsDto();
    dto.purchasingRateTypeId = settings.purchasingRateTypeId;
    dto.salesRateTypeId = settings.salesRateTypeId;
    dto.invoiceRateTypeId = settings.invoiceRateTypeId;
    return dto;
  }
}

export type ExchangeRateTypeRule = Pick<ExchangeRateType, 'id' | 'twoWay' | 'referenceCurrencyCode'>;
