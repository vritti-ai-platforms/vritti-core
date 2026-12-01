import { IsBoolean, IsUUID } from 'class-validator';

export class SetSupplierLegalEntityPostingBlockedDto {
  @IsUUID('7')
  supplierId: string;

  @IsBoolean()
  postingBlocked: boolean;
}
