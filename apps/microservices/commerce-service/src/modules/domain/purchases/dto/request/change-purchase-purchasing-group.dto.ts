import { IsOptional, IsUUID } from 'class-validator';

export class ChangePurchasePurchasingGroupDto {
  @IsUUID('7')
  id: string;

  @IsOptional()
  @IsUUID('7')
  purchasingGroupId: string | null;
}
