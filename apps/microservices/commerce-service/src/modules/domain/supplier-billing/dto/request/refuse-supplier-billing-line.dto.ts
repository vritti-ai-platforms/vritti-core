import { IsBoolean, IsUUID } from 'class-validator';

export class RefuseSupplierBillingLineDto {
  @IsUUID('7')
  supplierBillingId: string;

  @IsUUID('7')
  id: string;

  // Whether what the line bills is refused, or kept waiting for the goods
  @IsBoolean()
  isRefused: boolean;
}
