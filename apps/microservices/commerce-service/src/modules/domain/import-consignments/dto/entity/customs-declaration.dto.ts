import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type {
  CustomsDeclarationCharge,
  CustomsDeclarationStatus,
  CustomsDutyPayer,
  ExchangeRatio,
  ImportChargeKind,
} from '@/db/schema';
import type {
  CustomsDeclarationLineRow,
  CustomsDeclarationRow,
} from '../../repositories/customs-declarations.repository';

export class CustomsDeclarationChargeDto {
  id: string;
  code: string;
  name: string;
  kind: ImportChargeKind;
  isRecoverable: boolean;
  base: CurrencyAmountDto | null;
  calculatedAmount: CurrencyAmountDto | null;
  assessedAmount: CurrencyAmountDto | null;
  isAmountChanged: boolean;

  static from(charge: CustomsDeclarationCharge, currencyCode: string): CustomsDeclarationChargeDto {
    const dto = new CustomsDeclarationChargeDto();
    dto.id = charge.id;
    dto.code = charge.code;
    dto.name = charge.name;
    dto.kind = charge.kind;
    dto.isRecoverable = charge.isRecoverable;
    dto.base = amountOf(charge.base, currencyCode);
    dto.calculatedAmount = amountOf(charge.calculatedAmount, currencyCode);
    dto.assessedAmount = amountOf(charge.assessedAmount, currencyCode);
    dto.isAmountChanged = charge.isAmountChanged;
    return dto;
  }
}

export class CustomsDeclarationLineDto {
  id: string;
  consignmentLineId: string;
  inventoryItemName: string;
  commodityCode: string | null;
  originCountryCode: string | null;
  calculatedValue: CurrencyAmountDto | null;
  customsValue: CurrencyAmountDto | null;
  isValueChanged: boolean;
  charges: CustomsDeclarationChargeDto[];

  static from(
    row: CustomsDeclarationLineRow,
    charges: CustomsDeclarationCharge[],
    currencyCode: string,
  ): CustomsDeclarationLineDto {
    const dto = new CustomsDeclarationLineDto();
    dto.id = row.id;
    dto.consignmentLineId = row.consignmentLineId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.commodityCode = row.commodityCode;
    dto.originCountryCode = row.originCountryCode;
    dto.calculatedValue = amountOf(row.calculatedValue, currencyCode);
    dto.customsValue = amountOf(row.customsValue, currencyCode);
    dto.isValueChanged = row.isValueChanged;
    dto.charges = charges.map((charge) => CustomsDeclarationChargeDto.from(charge, currencyCode));
    return dto;
  }
}

export class CustomsDeclarationDto {
  id: string;
  amendsId: string | null;
  status: CustomsDeclarationStatus;
  declarationNumber: string;
  declarationDate: string;
  rates: Record<string, ExchangeRatio>;
  paidBy: CustomsDutyPayer;
  agentSupplierId: string | null;
  agentSupplierName: string | null;
  paidOn: string | null;
  paymentReference: string | null;
  notes: string | null;
  postedAt: string | null;
  customsValue: CurrencyAmountDto | null;
  // Everything customs charges, and the part of it that comes back; null while an amount is not known
  totalAmount: CurrencyAmountDto | null;
  recoverableAmount: CurrencyAmountDto | null;
  lines: CustomsDeclarationLineDto[];

  static from(
    row: CustomsDeclarationRow,
    lines: CustomsDeclarationLineRow[],
    charges: CustomsDeclarationCharge[],
    currencyCode: string,
  ): CustomsDeclarationDto {
    const chargesOf = (lineId: string) => charges.filter((charge) => charge.declarationLineId === lineId);
    const declared = lines.flatMap((line) => chargesOf(line.id));
    const dto = new CustomsDeclarationDto();
    dto.id = row.id;
    dto.amendsId = row.amendsId;
    dto.status = row.status;
    dto.declarationNumber = row.declarationNumber;
    dto.declarationDate = row.declarationDate;
    dto.rates = row.conversionRates;
    dto.paidBy = row.paidBy;
    dto.agentSupplierId = row.agentSupplierId;
    dto.agentSupplierName = row.agentSupplierName;
    dto.paidOn = row.paidOn;
    dto.paymentReference = row.paymentReference;
    dto.notes = row.notes;
    dto.postedAt = row.postedAt === null ? null : row.postedAt.toISOString();
    dto.customsValue = amountOf(totalOf(lines.map((line) => line.customsValue)), currencyCode);
    dto.totalAmount = amountOf(totalOf(declared.map((charge) => charge.assessedAmount)), currencyCode);
    dto.recoverableAmount = amountOf(
      totalOf(declared.filter((charge) => charge.isRecoverable).map((charge) => charge.assessedAmount)),
      currencyCode,
    );
    dto.lines = lines.map((line) => CustomsDeclarationLineDto.from(line, chargesOf(line.id), currencyCode));
    return dto;
  }
}

function amountOf(amount: bigint | null, currencyCode: string): CurrencyAmountDto | null {
  return amount === null ? null : CurrencyAmountDto.from(amount, currencyCode);
}

// Adds amounts up, or null when any of them is not known
export function totalOf(amounts: (bigint | null)[]): bigint | null {
  return amounts.reduce<bigint | null>(
    (total, amount) => (total === null || amount === null ? null : total + amount),
    0n,
  );
}
