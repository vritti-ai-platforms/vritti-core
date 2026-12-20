import { Trim } from '@vritti/api-sdk/decorators';
import { IsDateString, IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

export class SetOutboundDeliveryTransportDocumentDto {
  @IsUUID('7')
  id: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  number: string;

  @IsDateString({ strict: true })
  date: string;
}
