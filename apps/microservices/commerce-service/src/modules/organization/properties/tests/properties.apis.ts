import type { CreatedPropertyDto } from '@domain/properties/dto/entity/created-property.dto';
import type { CreatePropertyDto } from '@domain/properties/dto/request/create-property.dto';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';

declare global {
  interface CommerceApis {
    'org.properties.create': { takes: CreatePropertyDto; answers: CreateResponseDto<CreatedPropertyDto> };
  }
}

// A property that is a number in a measure, named by the measure's key
export const netWeight = { code: 'net-weight', name: 'Net Weight', type: 'NUMBER', decimalPlaces: 2 } as const;
