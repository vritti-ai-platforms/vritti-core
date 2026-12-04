import { IsUUID } from 'class-validator';

export class PurchasingGroupChoiceDto {
  @IsUUID('7')
  purchasingGroupId: string;
}
