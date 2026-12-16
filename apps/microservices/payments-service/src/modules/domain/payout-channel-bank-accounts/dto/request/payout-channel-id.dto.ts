import { IsUUID } from 'class-validator';

export class PayoutChannelIdDto {
  @IsUUID()
  id: string;
}
