import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AddSupplierOrderContactDto {
  @ApiProperty({ description: "One of the supplier company's active contacts (party relationship ID)" })
  @IsUUID('7')
  relationshipId: string;
}
