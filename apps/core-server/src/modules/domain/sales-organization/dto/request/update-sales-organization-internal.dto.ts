import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateSalesOrganizationInternalDto {
  @ApiPropertyOptional({ example: 'Sanjeevani Online' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ example: 'sanjeevani-online' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsCode()
  code?: string;
}
