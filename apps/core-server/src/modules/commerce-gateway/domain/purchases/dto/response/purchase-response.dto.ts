import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PURCHASE_STATUSES, type PurchaseStatus } from '../../constants/purchase.constants';
import { PurchaseRaisedBySiteResponseDto } from './purchase-raised-by-site-response.dto';

export class PurchaseResponseDto {
  @ApiProperty({ description: 'Purchase ID' })
  id: string;

  @ApiProperty({ description: 'Purchase number', example: 'PUR-202611-0001' })
  purchaseNumber: string;

  @ApiProperty({ description: 'Purchase status', enum: PURCHASE_STATUSES })
  status: PurchaseStatus;

  @ApiProperty({ description: 'Purchasing organization the purchase belongs to' })
  purchasingOrganizationId: string;

  @ApiPropertyOptional({
    description: 'Site that raised the purchase, for its own items; null when the purchasing organization raised it',
    type: String,
    nullable: true,
  })
  siteId: string | null;

  @ApiPropertyOptional({
    type: () => PurchaseRaisedBySiteResponseDto,
    description: 'The site that raised the purchase, named; null when the purchasing organization raised it',
    nullable: true,
  })
  raisedBySite: PurchaseRaisedBySiteResponseDto | null;

  @ApiProperty({ description: 'Whether an item needs posted quotations before it is released' })
  quotationsRequired: boolean;

  @ApiProperty({ description: 'Suppliers that must have posted a quotation for an item' })
  minQuotations: number;

  @ApiPropertyOptional({ description: 'Notes', type: String, nullable: true })
  notes: string | null;

  @ApiPropertyOptional({
    description: 'When the purchase was closed for receiving: nothing more is expected on it',
    type: String,
    nullable: true,
  })
  receivingClosedAt: string | null;

  @ApiPropertyOptional({ description: 'Why the purchase was closed for receiving', type: String, nullable: true })
  closeReason: string | null;

  @ApiPropertyOptional({
    description: 'When nothing was left to allocate, order, receive or invoice',
    type: String,
    nullable: true,
  })
  completedAt: string | null;

  @ApiPropertyOptional({ description: 'When the purchase was cancelled', type: String, nullable: true })
  cancelledAt: string | null;

  @ApiPropertyOptional({ description: 'Why the purchase was cancelled', type: String, nullable: true })
  cancelReason: string | null;

  @ApiProperty({ description: 'Created at' })
  createdAt: string;

  @ApiProperty({ description: 'Updated at' })
  updatedAt: string;
}
