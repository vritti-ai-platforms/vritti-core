import { IsString, IsUUID, MaxLength } from 'class-validator';

export class SetInternalSupplierCodeDto {
  @IsUUID('7')
  siteId: string;

  @IsString()
  @MaxLength(100)
  code: string;
}
