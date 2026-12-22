import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PURCHASE_APPROVAL_STATUSES,
  PURCHASE_STATUSES,
  PURCHASE_SUMMARIES,
  type PurchaseApprovalStatus,
  type PurchaseStatus,
  type PurchaseSummary,
} from '../../constants/purchase.constants';
import { PurchaseOwnerResponseDto } from './purchase-owner-response.dto';

export class PurchaseProgressSegmentsResponseDto {
  @ApiProperty({ description: 'Percent of the requested quantity invoiced', example: 20 })
  invoiced: number;

  @ApiProperty({ description: 'Percent received but not yet invoiced', example: 15.5 })
  received: number;

  @ApiProperty({ description: 'Percent on an open inbound delivery, not yet received', example: 10 })
  inTransit: number;

  @ApiProperty({ description: 'Percent on a live purchase order, not yet in transit or received', example: 20 })
  ordered: number;

  @ApiProperty({ description: 'Percent allocated to a supplier, not yet ordered', example: 14.5 })
  allocated: number;

  @ApiProperty({ description: 'Percent not yet allocated (the track); the six segments sum to 100', example: 20 })
  unallocated: number;
}

export class PurchaseProgressResponseDto {
  @ApiProperty({ description: 'Number of items, each weighing 1/N of the bar', example: 5 })
  itemCount: number;

  @ApiProperty({
    type: () => PurchaseProgressSegmentsResponseDto,
    description: 'Per-item pipeline shares averaged over the items, in percent (one decimal, summing to 100)',
  })
  segments: PurchaseProgressSegmentsResponseDto;
}

export class PurchaseGroupRefResponseDto {
  @ApiProperty({ description: 'Purchasing group ID' })
  id: string;

  @ApiProperty({ description: 'Purchasing group name', example: 'Medicines desk' })
  name: string;

  @ApiProperty({ description: 'Purchasing group code', example: 'medicines' })
  code: string;
}

export class PurchaseTableRowResponseDto {
  @ApiProperty({ description: 'Purchase ID' })
  id: string;

  @ApiProperty({ description: 'Purchase number', example: 'PUR-202611-0001' })
  purchaseNumber: string;

  @ApiProperty({ description: 'Purchase status', enum: PURCHASE_STATUSES })
  status: PurchaseStatus;

  @ApiProperty({
    description: 'Whether the purchasing organization has accepted it: DRAFT, SUBMITTED, REJECTED or APPROVED',
    enum: PURCHASE_APPROVAL_STATUSES,
  })
  approvalStatus: PurchaseApprovalStatus;

  @ApiProperty({ description: 'Purchasing organization the purchase belongs to' })
  purchasingOrganizationId: string;

  @ApiPropertyOptional({
    description:
      "Site that owns the purchase (raised by it or handed to it); null for the purchasing organization's own",
    type: String,
    nullable: true,
  })
  siteId: string | null;

  @ApiProperty({
    type: () => PurchaseOwnerResponseDto,
    description:
      'Who owns the purchase, named: its site (raised by the site or handed to it), or the purchasing organization',
  })
  owner: PurchaseOwnerResponseDto;

  @ApiPropertyOptional({
    description:
      'Where an open or closed purchase stands: its approval step until approved, then how far its items have got; null once completed or cancelled',
    enum: PURCHASE_SUMMARIES,
    nullable: true,
  })
  summary: PurchaseSummary | null;

  @ApiProperty({
    type: [PurchaseGroupRefResponseDto],
    description:
      "The purchasing groups its items are bought by, each once, by name (at a site, over the site's own items)",
  })
  purchasingGroups: PurchaseGroupRefResponseDto[];

  @ApiProperty({ description: 'Number of items' })
  itemCount: number;

  @ApiProperty({ type: () => PurchaseProgressResponseDto, description: 'Unit-free purchase progress across the items' })
  progress: PurchaseProgressResponseDto;

  @ApiProperty({ description: 'Created at' })
  createdAt: string;
}
