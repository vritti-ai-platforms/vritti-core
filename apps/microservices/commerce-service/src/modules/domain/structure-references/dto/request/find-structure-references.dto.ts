import { Type } from 'class-transformer';
import { IsIn, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { type StructureOwner, StructureOwnerValues } from '@/db/schema';

// A workspace that holds the rows being asked about
export class StructureOwnerRefDto {
  @IsIn(Object.values(StructureOwnerValues))
  owner: StructureOwner;

  @IsUUID()
  ownerId: string;
}

export class FindStructureReferencesDto extends StructureOwnerRefDto {
  // Counts only rows that also hold this workspace (a site's rows within one purchasing organization)
  @IsOptional()
  @ValidateNested()
  @Type(() => StructureOwnerRefDto)
  within?: StructureOwnerRefDto;
}
