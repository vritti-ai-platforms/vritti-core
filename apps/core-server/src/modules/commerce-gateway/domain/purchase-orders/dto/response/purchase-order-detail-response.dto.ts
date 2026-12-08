import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { PurchaseOrderResponseDto } from './purchase-order-response.dto';

export class PurchaseOrderDetailResponseDto extends PurchaseOrderResponseDto {
  @ApiProperty({
    type: CurrencyAmountDto,
    description:
      "Total from which the order needs approval, in the currency of the supplier's purchasing-organization record it was copied from (else the order's); zero when every total does",
  })
  approvalThreshold: CurrencyAmountDto;

  @ApiProperty({
    description:
      "True when the user is one of the supplier's enrollment approvers at the site and did not ask to send it",
  })
  canApprove: boolean;

  @ApiProperty({ description: "True when the user is one of the supplier's enrollment approvers at the site" })
  canReject: boolean;

  @ApiProperty({ description: "Whether its lines may name a new MRP instead of one of the item's" })
  canAddItemMrps: boolean;

  @ApiPropertyOptional({
    description: 'Name of the user who last asked to send the order',
    type: String,
    nullable: true,
  })
  sendRequestedByName: string | null;

  @ApiPropertyOptional({ description: 'Name of the user who approved the order', type: String, nullable: true })
  approvedByName: string | null;

  @ApiPropertyOptional({ description: 'Name of the user who last rejected the order', type: String, nullable: true })
  rejectedByName: string | null;
}
