import { IsNotEmpty, IsUUID } from 'class-validator';

export class UnverifyOrderAllocationDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  allocationId: string;
}
