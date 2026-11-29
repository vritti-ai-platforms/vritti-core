import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID } from 'class-validator';

export class ReorderPurchasingOrganizationsInternalDto {
  @ApiProperty({ description: 'Purchasing organization IDs in their new order', type: [String] })
  @IsArray()
  @IsUUID('7', { each: true })
  ids: string[];
}
