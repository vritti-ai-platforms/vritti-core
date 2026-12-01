import { IsUUID } from 'class-validator';
import { PurchasingGroupChoiceDto } from './purchasing-group-choice.dto';

export class SetItemPurchasingGroupDto extends PurchasingGroupChoiceDto {
  @IsUUID('7')
  inventoryItemId: string;
}
