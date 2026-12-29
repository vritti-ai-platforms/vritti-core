import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import {
  IMPORT_DELIVERY_TERMS,
  type ImportConsignmentStatus,
  ImportConsignmentStatusValues,
  type ImportDeliveryTerms,
} from '../../import-consignment-values';

export class ImportConsignmentResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  consignmentNumber: string;

  @ApiProperty()
  legalEntityId: string;

  @ApiProperty()
  siteId: string;

  @ApiProperty()
  siteName: string;

  @ApiProperty()
  siteCode: string;

  @ApiProperty({ enum: Object.values(ImportConsignmentStatusValues) })
  status: ImportConsignmentStatus;

  @ApiProperty({ description: 'Country the goods are imported into' })
  countryCode: string;

  @ApiProperty({ description: "The legal entity's currency, which duty and costs are worked out in" })
  currencyCode: string;

  @ApiProperty({ enum: IMPORT_DELIVERY_TERMS })
  deliveryTerms: ImportDeliveryTerms;

  @ApiPropertyOptional({ type: String, nullable: true })
  deliveryTermsPlace: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  transportDocumentNumber: string | null;

  @ApiProperty()
  expectedArrivalDate: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  notes: string | null;

  @ApiProperty({ type: [String] })
  supplierNames: string[];

  @ApiProperty({ type: [String] })
  deliveryNumbers: string[];

  @ApiPropertyOptional({
    type: String,
    description: 'Number of the declaration customs assessed it by',
    nullable: true,
  })
  declarationNumber: string | null;

  @ApiProperty()
  hasReceivedGoods: boolean;

  @ApiProperty({ description: 'While nothing of it was received, assessed or invoiced' })
  canDelete: boolean;

  @ApiProperty()
  createdAt: string;
}

export class ImportConsignmentTableResponseDto extends TableResponseDto<ImportConsignmentResponseDto> {
  @ApiProperty({ type: [ImportConsignmentResponseDto] })
  declare result: ImportConsignmentResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}

export class ImportConsignmentCountsResponseDto {
  @ApiProperty()
  lineCount: number;

  @ApiProperty()
  costCount: number;

  @ApiProperty()
  declarationCount: number;
}

export class ImportConsignmentLineResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  inboundDeliveryId: string;

  @ApiProperty()
  deliveryNumber: string;

  @ApiProperty()
  supplierId: string;

  @ApiProperty()
  supplierName: string;

  @ApiProperty()
  purchaseOrderId: string;

  @ApiProperty()
  poNumber: string;

  @ApiProperty()
  inventoryItemId: string;

  @ApiProperty()
  inventoryItemName: string;

  @ApiProperty({ description: "The item's stock unit, which both quantities are in" })
  uomSymbol: string;

  @ApiProperty()
  quantity: number;

  @ApiProperty()
  receivedQuantity: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  commodityCode: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  originCountryCode: string | null;
}
