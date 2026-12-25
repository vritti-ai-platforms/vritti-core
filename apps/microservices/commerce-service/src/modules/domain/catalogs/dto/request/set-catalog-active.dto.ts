import { IsBoolean, IsUUID } from 'class-validator';

export class SetCatalogActiveDto {
  @IsUUID('7')
  id: string;

  @IsBoolean()
  isActive: boolean;
}
