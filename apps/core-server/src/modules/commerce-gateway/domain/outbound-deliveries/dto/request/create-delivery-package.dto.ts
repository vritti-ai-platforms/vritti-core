import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class CreateDeliveryPackageDto {
  @ApiPropertyOptional({
    description:
      'The packaging type the package is made from: its size is copied and its material held. Left out or null for an item that goes in its own packaging',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  packagingTypeId?: string | null;
}
