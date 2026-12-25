import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AddCategoryPropertyDto {
  @ApiProperty({
    description: 'An active property the category does not already have or get from a category above it',
    format: 'uuid',
  })
  @IsUUID('7')
  propertyId: string;
}
