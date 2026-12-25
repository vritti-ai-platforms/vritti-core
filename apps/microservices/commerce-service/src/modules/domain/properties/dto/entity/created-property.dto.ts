import type { PropertyType } from '@/db/schema';

export class CreatedPropertyDto {
  id: string;
  code: string;
  type: PropertyType;
  unitGroup: { id: string; name: string } | null;
}
