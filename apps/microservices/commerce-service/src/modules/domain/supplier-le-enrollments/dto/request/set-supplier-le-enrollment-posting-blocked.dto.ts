import { IsBoolean, IsUUID } from 'class-validator';

export class SetSupplierLeEnrollmentPostingBlockedDto {
  @IsUUID('7')
  supplierId: string;

  @IsBoolean()
  postingBlocked: boolean;
}
