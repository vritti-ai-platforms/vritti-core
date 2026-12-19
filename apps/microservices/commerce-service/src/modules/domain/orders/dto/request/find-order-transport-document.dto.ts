import { IsUUID } from 'class-validator';

export class FindOrderTransportDocumentDto {
  @IsUUID('7')
  id: string;
}
