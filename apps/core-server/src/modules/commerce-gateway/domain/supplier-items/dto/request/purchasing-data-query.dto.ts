import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class PurchasingDataQueryDto {
  @ApiPropertyOptional({ description: "One of the purchasing organization's sites; every site when omitted" })
  @IsOptional()
  @IsUUID('7')
  siteId?: string;
}
