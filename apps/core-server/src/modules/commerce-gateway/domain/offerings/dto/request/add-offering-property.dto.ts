import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AddOfferingPropertyDto {
  @ApiProperty({
    description: 'An active property the offering does not already get from its category',
    format: 'uuid',
  })
  @IsUUID('7')
  propertyId: string;
}
