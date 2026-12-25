import { IsBoolean, IsUUID } from 'class-validator';

export class SetPriceElementActiveDto {
  @IsUUID('7')
  id: string;

  @IsBoolean()
  isActive: boolean;
}
