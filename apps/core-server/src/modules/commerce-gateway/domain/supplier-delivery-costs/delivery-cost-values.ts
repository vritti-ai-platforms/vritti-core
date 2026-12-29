// What a delivery cost is for, how it is charged and how one amount for a whole order is shared over its lines, as
// commerce-service names them
export const DeliveryCostCategoryValues = { FREIGHT: 'FREIGHT', INSURANCE: 'INSURANCE', CUSTOMS: 'CUSTOMS' } as const;
export type DeliveryCostCategory = (typeof DeliveryCostCategoryValues)[keyof typeof DeliveryCostCategoryValues];

export const DeliveryCostCalculationValues = {
  FIXED: 'FIXED',
  PER_QUANTITY: 'PER_QUANTITY',
  PERCENT: 'PERCENT',
  PER_GROSS_WEIGHT: 'PER_GROSS_WEIGHT',
  PER_NET_WEIGHT: 'PER_NET_WEIGHT',
  PER_VOLUME: 'PER_VOLUME',
} as const;
export type DeliveryCostCalculation =
  (typeof DeliveryCostCalculationValues)[keyof typeof DeliveryCostCalculationValues];

export const DeliveryCostDistributionValues = {
  BY_VALUE: 'BY_VALUE',
  BY_QUANTITY: 'BY_QUANTITY',
  EQUAL: 'EQUAL',
} as const;
export type DeliveryCostDistribution =
  (typeof DeliveryCostDistributionValues)[keyof typeof DeliveryCostDistributionValues];

// The most breaks one delivery cost keeps
export const MAX_DELIVERY_COST_SCALES = 20;
