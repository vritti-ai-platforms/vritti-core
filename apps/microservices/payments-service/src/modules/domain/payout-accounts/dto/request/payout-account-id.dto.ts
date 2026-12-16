import { IsUUID } from 'class-validator';

export class PayoutAccountIdDto {
  @IsUUID()
  id: string;
}
