import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SupplyingSiteResponseDto } from './supplying-site-response.dto';

export class SupplierResponseDto {
  @ApiProperty({ description: 'Supplier ID' })
  id: string;

  @ApiProperty({ description: 'The party this supplier represents' })
  partyId: string;

  @ApiProperty({ description: 'Display name of the linked party', example: 'Acme Foods Pvt Ltd' })
  partyName: string;

  @ApiPropertyOptional({ description: 'Type of the linked party (COMPANY or PERSON); on the detail response' })
  partyType?: string;

  @ApiProperty({ description: 'Unique supplier code', example: 'SUP-001' })
  code: string;

  @ApiProperty({
    description: 'The site an internal supplier is (one of ours, supplying by stock transfer); null for an outside one',
    nullable: true,
  })
  supplyingSiteId: string | null;

  @ApiProperty({
    type: () => SupplyingSiteResponseDto,
    description: 'The site an internal supplier is, named; null for an outside supplier',
    nullable: true,
  })
  supplyingSite: SupplyingSiteResponseDto | null;

  @ApiPropertyOptional({ description: 'Additional notes', nullable: true })
  notes: string | null;

  @ApiProperty({ description: 'Whether buying from the supplier is blocked in every purchasing organization' })
  purchasingBlocked: boolean;

  @ApiProperty({ description: "Whether posting the supplier's invoices and payments is blocked in every legal entity" })
  postingBlocked: boolean;

  @ApiProperty({ description: 'Whether the supplier is active' })
  isActive: boolean;

  @ApiProperty({ description: 'Whether it may bill the freight of any order' })
  isCarrier: boolean;

  @ApiProperty({ description: 'Whether it may bill the customs of any order' })
  isCustomsAgent: boolean;

  @ApiProperty({ description: 'Whether it may bill the insurance of an import' })
  isInsurer: boolean;

  @ApiPropertyOptional({
    description: "The party's tax ID (PAN, TIN, EIN, UTR or ABN) from its identifiers, when on record; detail only",
    nullable: true,
  })
  partyTaxId?: string | null;

  @ApiPropertyOptional({ description: 'The identifier type of partyTaxId; detail only', nullable: true })
  partyTaxIdType?: string | null;

  @ApiPropertyOptional({ description: 'Purchasing organizations the supplier is enrolled in; detail only' })
  purchasingOrgCount?: number;

  @ApiPropertyOptional({ description: 'Legal entities the supplier is enrolled in; detail only' })
  legalEntityCount?: number;

  @ApiPropertyOptional({ description: 'Items the supplier sells, one row per item and unit; detail only' })
  itemCount?: number;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}
