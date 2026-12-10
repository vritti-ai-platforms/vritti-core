import { ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsOptional, IsUUID } from 'class-validator';

export class PostSupplierQuotationDto {
  @ApiPropertyOptional({
    description: "Sites of the purchasing organization the prices are for; left out or empty, they're for every site",
    type: [String],
    format: 'uuid',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  siteIds?: string[];
}
