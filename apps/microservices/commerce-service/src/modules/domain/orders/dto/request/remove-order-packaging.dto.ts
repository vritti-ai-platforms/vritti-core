import { IsNotEmpty, IsUUID } from 'class-validator';

export class RemoveOrderPackagingDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  allocationId: string;
}
