import { IsNotEmpty, IsUUID } from 'class-validator';

export class UnverifyDeliveryAllocationDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  allocationId: string;
}
