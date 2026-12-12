import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class SetPurchaseOrderSupplierContactDto {
  @ApiPropertyOptional({
    description:
      "Order contact: the person's party ID, an active contact of the supplier company; null clears it, left out keeps it",
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  orderPersonId?: string | null;

  @ApiPropertyOptional({
    description:
      'Email communication the order goes to, of the supplier company or the order contact; null clears it, left out keeps it',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  orderEmailCommunicationId?: string | null;

  @ApiPropertyOptional({
    description:
      'Phone communication for the order, of the supplier company or the order contact; null clears it, left out keeps it',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  orderPhoneCommunicationId?: string | null;

  @ApiPropertyOptional({
    description:
      "Address the order goes to, one of the supplier company's active addresses; null clears it, left out keeps it",
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  orderAddressId?: string | null;
}
