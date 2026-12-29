export const ImportChargeKindValues = { DUTY: 'DUTY', IMPORT_TAX: 'IMPORT_TAX', FEE: 'FEE' } as const;
export type ImportChargeKind = (typeof ImportChargeKindValues)[keyof typeof ImportChargeKindValues];

export const ImportTariffCalculationValues = {
  PERCENT: 'PERCENT',
  PER_QUANTITY: 'PER_QUANTITY',
  PERCENT_PLUS_PER_QUANTITY: 'PERCENT_PLUS_PER_QUANTITY',
  HIGHER_OF_BOTH: 'HIGHER_OF_BOTH',
  LOWER_OF_BOTH: 'LOWER_OF_BOTH',
} as const;
export type ImportTariffCalculation =
  (typeof ImportTariffCalculationValues)[keyof typeof ImportTariffCalculationValues];
