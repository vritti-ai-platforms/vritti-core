import { ActivityPageResponseDto, ActivityResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { ApiProperty } from '@nestjs/swagger';
import { PURCHASE_ACTIVITY_ACTIONS, type PurchaseActivityAction } from '@vritti/commerce-activities';

export class PurchaseActivityResponseDto extends ActivityResponseDto {
  @ApiProperty({ description: 'What was done to the purchase', enum: PURCHASE_ACTIVITY_ACTIONS })
  declare action: PurchaseActivityAction;

  @ApiProperty({
    description:
      "The action's details: purchase.rejected, purchase.quotations_not_required and purchase.cancelled { reason }, purchase.closed and purchase.min_quotations_changed { reason | null }, purchase.quotations_required { minQuotations }, purchase.items_added and purchase.items_removed { items: { id, name, quantity, unit }[] }, purchase.item_changed { item: { id, name }, unit }, purchase.items_needed_by_set { items, neededBy }, purchase.items_order_date_set { items, defaultOrderDate, movedAllocations }; {} for the rest. An item's id is its inventory item's",
    type: Object,
  })
  declare params: Record<string, unknown>;
}

export class PurchaseActivityPageResponseDto extends ActivityPageResponseDto {
  @ApiProperty({ description: 'The page of activities, the newest first', type: [PurchaseActivityResponseDto] })
  declare activities: PurchaseActivityResponseDto[];
}
