import { IsDateString, IsUUID } from 'class-validator';

// The day a drag was made on, to find the stretch its order holds for — where the move starts and ends by default
export class SourcingRuleMoveDefaultsQueryDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsDateString({ strict: true })
  on: string;
}
