import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PURCHASE_ACTIONS,
  PURCHASE_SUMMARIES,
  type PurchaseAction,
  type PurchaseSummary,
} from '../../constants/purchase.constants';
import { PurchaseProgressResponseDto } from './purchase-table-row-response.dto';

export class PurchaseBlockersResponseDto {
  @ApiPropertyOptional({
    description: 'Why quotations cannot be required now: already required, or an item was released without them',
    type: String,
    nullable: true,
  })
  enableQuotations: string | null;

  @ApiPropertyOptional({
    description:
      'Why it cannot be submitted for approval now (empty, submitted already, approved, or a purchase only its site submits)',
    type: String,
    nullable: true,
  })
  submit: string | null;

  @ApiPropertyOptional({
    description: 'Why it cannot be withdrawn now (not submitted, or a purchase only its site withdraws)',
    type: String,
    nullable: true,
  })
  withdraw: string | null;

  @ApiPropertyOptional({
    description: 'Why it cannot be approved now (empty or approved already)',
    type: String,
    nullable: true,
  })
  approve: string | null;

  @ApiPropertyOptional({
    description: 'Why it cannot be rejected now (only a submitted purchase is rejected)',
    type: String,
    nullable: true,
  })
  reject: string | null;

  @ApiPropertyOptional({
    description: 'Why no item can be released now, such as every item being released already',
    type: String,
    nullable: true,
  })
  release: string | null;

  @ApiPropertyOptional({ description: 'Why the purchase cannot be closed now', type: String, nullable: true })
  close: string | null;

  @ApiPropertyOptional({ description: 'Why the purchase cannot be cancelled now', type: String, nullable: true })
  cancel: string | null;

  @ApiPropertyOptional({ description: 'Why the purchase cannot be deleted now', type: String, nullable: true })
  delete: string | null;
}

export class PurchaseCountsResponseDto {
  @ApiProperty({ description: 'Number of items' })
  itemCount: number;

  @ApiProperty({ description: "Suppliers the purchase's items are allocated to" })
  supplierCount: number;

  @ApiProperty({ description: 'Quotations linked to the purchase, in any status' })
  quotationCount: number;
}

export class PurchaseProgressSummaryResponseDto extends PurchaseProgressResponseDto {
  @ApiPropertyOptional({
    description:
      'Where an open or closed purchase stands: its approval step until approved, then how far its items have got; null once completed or cancelled',
    enum: PURCHASE_SUMMARIES,
    nullable: true,
  })
  summary: PurchaseSummary | null;
}

export class PurchaseActionsResponseDto {
  @ApiProperty({
    description: 'Actions the caller may take on the purchase now',
    enum: PURCHASE_ACTIONS,
    isArray: true,
  })
  availableActions: PurchaseAction[];

  @ApiProperty({ type: () => PurchaseBlockersResponseDto, description: 'Why each blocked action is blocked' })
  blockers: PurchaseBlockersResponseDto;
}
