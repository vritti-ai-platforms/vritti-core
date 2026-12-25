import { IsBoolean, IsUUID } from 'class-validator';

export class SetPropertyActiveDto {
  @IsUUID('7')
  id: string;

  @IsBoolean()
  isActive: boolean;
}
