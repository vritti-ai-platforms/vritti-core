import { BatchSizeDto } from '@domain/uom-conversions/dto/request/batch-size.dto';
import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';

export class AddLotDto {
  @IsUUID('7')
  @IsNotEmpty()
  adjustmentId: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lotNumber: string;

  @IsOptional()
  @IsDateString()
  manufacturingDate?: string | null;

  @IsDateString()
  @IsNotEmpty()
  expiryDate: string;

  @IsOptional()
  @IsString()
  mrp?: string | null;

  // What the batch was measured at, for an item with a unit whose size varies by batch
  @IsOptional()
  @ValidateNested()
  @Type(() => BatchSizeDto)
  size?: BatchSizeDto;
}
