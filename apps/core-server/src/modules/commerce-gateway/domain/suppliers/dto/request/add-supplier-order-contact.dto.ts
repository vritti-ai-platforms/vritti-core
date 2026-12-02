import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AddSupplierOrderContactDto {
  @ApiProperty({ description: "A person who is one of the supplier company's active contacts (PERSON party ID)" })
  @IsUUID('7')
  personId: string;
}
