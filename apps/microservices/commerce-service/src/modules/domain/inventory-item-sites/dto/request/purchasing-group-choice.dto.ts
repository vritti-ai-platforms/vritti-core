import { IsUUID, ValidateIf } from 'class-validator';

export class PurchasingGroupChoiceDto {
  // Null clears the group
  @ValidateIf((_, value) => value !== null)
  @IsUUID('7')
  purchasingGroupId: string | null;
}
