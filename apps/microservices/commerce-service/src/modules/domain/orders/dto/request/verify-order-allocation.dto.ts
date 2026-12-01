import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

// Verifies one pick of the order: by the code scanned off the stock, or by naming the pick. One of the two is given
export class VerifyOrderAllocationDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  // The serial number, lot number or SKU read off the picked stock
  @IsOptional()
  @IsString()
  @MaxLength(100)
  code?: string;

  @IsOptional()
  @IsUUID('7')
  allocationId?: string;
}
