import type { Address } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { StockTransferDocumentType } from '@/db/schema';
import type { StockTransferIssueLineRow } from '../../repositories/stock-transfer-issue-lines.repository';
import type { StockTransferIssueRow } from '../../repositories/stock-transfer-issues.repository';
import {
  reversalOf,
  type StockTransferIssueReversal,
  type StockTransferSalesInvoiceRef,
  salesInvoiceOf,
} from './stock-transfer-issue-row.dto';

export type StockTransferTransportDocumentDto = {
  name: string;
  number: string;
  date: string;
  validUntil: string | null;
  vehicleNumber: string | null;
  transporterName: string | null;
  transporterId: string | null;
  distanceKm: number | null;
};

export class StockTransferIssueLineDto {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  sku: string;
  commodityCode: string | null;
  stockUomSymbol: string;
  // Null where the receiving site reads it: it doesn't see the supplying site's locations
  locationName: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  stockQty: number;
  unitCost: CurrencyAmountDto;
  // The price per stock unit sold to another legal entity: cost plus the transfer's markup; none within one
  unitPrice: CurrencyAmountDto | null;

  // Shapes one line of an issue
  static from(row: StockTransferIssueLineRow, currencyCode: string): StockTransferIssueLineDto {
    const dto = new StockTransferIssueLineDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.itemName;
    dto.sku = row.itemSku;
    dto.commodityCode = row.commodityCode;
    dto.stockUomSymbol = row.stockUomSymbol;
    dto.locationName = row.locationName;
    dto.lotNumber = row.lotNumber;
    dto.expiryDate = row.expiryDate;
    dto.stockQty = row.stockQty;
    dto.unitCost = CurrencyAmountDto.from(row.unitCost, currencyCode);
    dto.unitPrice = row.unitPrice === null ? null : CurrencyAmountDto.from(row.unitPrice, currencyCode);
    return dto;
  }
}

export class StockTransferIssueDto {
  id: string;
  issueNumber: string;
  transfer: { id: string; transferNumber: string };
  siteId: string;
  receivingSiteId: string;
  legalEntityId: string;
  issueDate: string;
  documentType: StockTransferDocumentType;
  valueAtCost: CurrencyAmountDto;
  transportDocument: StockTransferTransportDocumentDto | null;
  salesInvoice: StockTransferSalesInvoiceRef | null;
  reversal: StockTransferIssueReversal | null;
  senderAddress: Address;
  receiverAddress: Address;
  postedBy: string;
  postedAt: Date;
  createdAt: Date;
  lines: StockTransferIssueLineDto[];

  // Shapes an issue with its lines, for its page and its delivery note
  static from(row: StockTransferIssueRow, lines: StockTransferIssueLineRow[]): StockTransferIssueDto {
    const dto = new StockTransferIssueDto();
    dto.id = row.id;
    dto.issueNumber = row.issueNumber;
    dto.transfer = { id: row.stockTransferId, transferNumber: row.transferNumber };
    dto.siteId = row.siteId;
    dto.receivingSiteId = row.receivingSiteId;
    dto.legalEntityId = row.legalEntityId;
    dto.issueDate = row.issueDate;
    dto.documentType = row.documentType;
    dto.valueAtCost = CurrencyAmountDto.from(row.value, row.currencyCode);
    dto.transportDocument =
      row.transportDocumentName && row.transportDocumentNumber && row.transportDocumentDate
        ? {
            name: row.transportDocumentName,
            number: row.transportDocumentNumber,
            date: row.transportDocumentDate,
            validUntil: row.transportDocumentValidUntil,
            vehicleNumber: row.vehicleNumber,
            transporterName: row.transporterName,
            transporterId: row.transporterId,
            distanceKm: row.distanceKm,
          }
        : null;
    dto.salesInvoice = salesInvoiceOf(row);
    dto.reversal = reversalOf(row);
    dto.senderAddress = row.senderAddress;
    dto.receiverAddress = row.receiverAddress;
    dto.postedBy = row.postedBy;
    dto.postedAt = row.postedAt;
    dto.createdAt = row.createdAt;
    dto.lines = lines.map((line) => StockTransferIssueLineDto.from(line, row.currencyCode));
    return dto;
  }
}
