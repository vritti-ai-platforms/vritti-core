import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { IsArray, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';

export class PropertyListValueInputDto {
  @IsOptional()
  @IsUUID('7')
  id?: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsCode()
  code: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  value: string;
}

export class UpsertPropertyValuesDto {
  @IsUUID('7')
  propertyId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PropertyListValueInputDto)
  values: PropertyListValueInputDto[];
}
