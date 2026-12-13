import { IsNotEmpty, IsUUID } from 'class-validator';

export class RemoveOrderItemDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  itemId: string;
}
