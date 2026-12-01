import { IsBoolean, IsUUID } from 'class-validator';

export class SetSupplierPostingBlockedDto {
  @IsUUID('7')
  id: string;

  @IsBoolean()
  postingBlocked: boolean;
}
