import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export const ORDERS_LABELS_LIMIT = 50;

export class FindOrdersLabelsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(ORDERS_LABELS_LIMIT)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  orderIds: string[];
}
