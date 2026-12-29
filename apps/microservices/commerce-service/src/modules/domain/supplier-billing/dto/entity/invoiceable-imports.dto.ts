import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { BilledCostCategory } from '@/db/schema';
import type { InvoiceableImportCostRow, ReimbursableDutyRow } from '../../repositories/invoiceable-imports.repository';

export class InvoiceableImportCostDto {
  importConsignmentCostId: string;
  consignmentId: string;
  consignmentNumber: string;
  category: BilledCostCategory;
  description: string | null;
  amount: CurrencyAmountDto;

  static from(row: InvoiceableImportCostRow): InvoiceableImportCostDto {
    const dto = new InvoiceableImportCostDto();
    dto.importConsignmentCostId = row.id;
    dto.consignmentId = row.consignmentId;
    dto.consignmentNumber = row.consignmentNumber;
    dto.category = row.category;
    dto.description = row.description;
    dto.amount = CurrencyAmountDto.from(row.amount, row.currencyCode);
    return dto;
  }
}

export class ReimbursableDutyDto {
  customsDeclarationId: string;
  declarationNumber: string;
  consignmentId: string;
  consignmentNumber: string;
  assessedAmount: CurrencyAmountDto;
  // What no live invoice asks back yet
  openAmount: CurrencyAmountDto;

  static from(row: ReimbursableDutyRow): ReimbursableDutyDto {
    const dto = new ReimbursableDutyDto();
    dto.customsDeclarationId = row.id;
    dto.declarationNumber = row.declarationNumber;
    dto.consignmentId = row.consignmentId;
    dto.consignmentNumber = row.consignmentNumber;
    dto.assessedAmount = CurrencyAmountDto.from(BigInt(row.assessed), row.currencyCode);
    dto.openAmount = CurrencyAmountDto.from(openDutyOf(row), row.currencyCode);
    return dto;
  }
}

// What an import's customs agent or carrier may still invoice: costs no invoice settles, and duty it paid for us
export class InvoiceableImportsDto {
  costs: InvoiceableImportCostDto[];
  duties: ReimbursableDutyDto[];
}

// What of a duty no live invoice asks back yet, nothing once they ask for more than customs charged
export function openDutyOf(row: Pick<ReimbursableDutyRow, 'assessed' | 'claimed'>): bigint {
  const open = BigInt(row.assessed) - BigInt(row.claimed);
  return open > 0n ? open : 0n;
}
