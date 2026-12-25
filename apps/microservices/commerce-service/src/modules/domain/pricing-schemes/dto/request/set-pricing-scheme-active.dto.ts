import { IsBoolean, IsUUID } from 'class-validator';

export class SetPricingSchemeActiveDto {
  @IsUUID('7')
  id: string;

  @IsBoolean()
  isActive: boolean;
}
