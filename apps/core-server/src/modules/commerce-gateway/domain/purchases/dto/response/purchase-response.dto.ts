import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PURCHASE_APPROVAL_STATUSES,
  PURCHASE_STATUSES,
  type PurchaseApprovalStatus,
  type PurchaseStatus,
} from '../../constants/purchase.constants';
import { PurchaseOwnerResponseDto } from './purchase-owner-response.dto';

export class PurchaseResponseDto {
  @ApiProperty({ description: 'Purchase ID' })
  id: string;

  @ApiProperty({ description: 'Purchase number', example: 'PUR-202611-0001' })
  purchaseNumber: string;

  @ApiProperty({ description: 'Purchase status', enum: PURCHASE_STATUSES })
  status: PurchaseStatus;

  @ApiProperty({
    description:
      'Whether a user with the approve permission has approved the purchase: DRAFT and REJECTED whoever raised it changes and submits, SUBMITTED waits for approval, APPROVED is bought and fixed for whoever raised it',
    enum: PURCHASE_APPROVAL_STATUSES,
  })
  approvalStatus: PurchaseApprovalStatus;

  @ApiPropertyOptional({
    description: 'Why the purchasing organization rejected it, while it is rejected',
    type: String,
    nullable: true,
  })
  rejectionReason: string | null;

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
