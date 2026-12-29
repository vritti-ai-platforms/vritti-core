import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { IsISO31661Alpha2, IsOptional, IsUUID } from 'class-validator';

export class ImportChargesSelectQueryDto extends SelectOptionsQueryDto {
  @IsOptional()
  @IsISO31661Alpha2()
  countryCode?: string;

  @IsOptional()
  @IsUUID('7')
  excludeId?: string;
}
