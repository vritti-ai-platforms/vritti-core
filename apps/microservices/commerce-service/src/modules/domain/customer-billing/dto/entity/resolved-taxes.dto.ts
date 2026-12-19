export interface ResolvedComponentTax {
  taxComponentId: string;
  componentCode: string;
  componentName: string;
  rate: string;
  taxableValue: bigint;
  taxAmount: bigint;
}

export interface ResolvedLineTaxes {
  inventoryItemId: string;
  taxClassId: string;
  taxGroupId: string;
  taxableValue: bigint;
  taxAmount: bigint;
  taxes: ResolvedComponentTax[];
}
