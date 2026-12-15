import { ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

export class PurchaseTypesSelectQueryDto extends SelectOptionsQueryDto {
  @ApiPropertyOptional({
    description: 'true for an internal supplier (one of our sites): only Stock Transfer; otherwise every other type',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  internalSupplier?: boolean;
}
