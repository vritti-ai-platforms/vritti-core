import { IsUUID } from 'class-validator';

export class DeleteSourcingRuleDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsUUID('7')
  id: string;
}
