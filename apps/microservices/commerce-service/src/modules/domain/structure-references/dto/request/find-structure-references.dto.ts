import { IsIn, IsUUID } from 'class-validator';
import { type StructureOwner, StructureOwnerValues } from '@/db/schema';

export class FindStructureReferencesDto {
  @IsIn(Object.values(StructureOwnerValues))
  owner: StructureOwner;

  @IsUUID()
  ownerId: string;
}
