export class PropertyValuesChangeDto {
  propertyId: string;
  propertyCode: string;
  propertyName: string;
  valueCount: number;
  added: string[];
  removed: string[];
  renamed: { code: string; from: string; to: string }[];
}
