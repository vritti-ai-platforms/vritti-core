import { IsBoolean, IsUUID } from 'class-validator';

export class SetPriceListActiveDto {
  @IsUUID('7')
  id: string;

  @IsBoolean()
  isActive: boolean;
}
