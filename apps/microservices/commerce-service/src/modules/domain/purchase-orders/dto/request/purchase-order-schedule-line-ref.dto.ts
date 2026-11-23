import { IsUUID } from 'class-validator';

export class PurchaseOrderScheduleLineRefDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  itemId: string;

  @IsUUID('7')
  scheduleLineId: string;
}
