import { IsUUID } from 'class-validator';

export class FindOutboundDeliveryTransportDocumentDto {
  @IsUUID('7')
  id: string;
}
