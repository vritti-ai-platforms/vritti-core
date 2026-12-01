import { IsBoolean, IsUUID } from 'class-validator';

export class SetPurchasingGroupActiveDto {
  @IsUUID('7')
  id: string;

  @IsBoolean()
  isActive: boolean;
}
