import type { CreatedPropertyDto } from '@domain/properties/dto/entity/created-property.dto';
import type { CreatePropertyDto } from '@domain/properties/dto/request/create-property.dto';
import { startCommerce } from '@test/app';
import type { TestOrganization } from '@test/organization';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import type { SelectOptionsQueryDto, SelectQueryResult } from '@vritti/api-sdk/select';
import { OrgPropertiesModule } from '../../organization/properties/properties.module';
import { SelectModule } from '../select.module';

declare global {
  interface CommerceApis {
    'select.uom': { takes: { mode: 'units'; measure?: string }; answers: SelectQueryResult };
    'select.uomMeasures': { takes: Partial<SelectOptionsQueryDto>; answers: SelectQueryResult };
    'org.properties.create': { takes: CreatePropertyDto; answers: CreateResponseDto<CreatedPropertyDto> };
  }
}

const commerce = startCommerce(SelectModule, OrgPropertiesModule);
let org: TestOrganization;
beforeEach(() => {
  org = commerce.newOrganization();
});

describe('select.uomMeasures', () => {
  it('offers the measures by their key, narrowed by a search and paged', async () => {
    const { options, hasMore } = await org.call('select.uomMeasures', { search: 'weight', limit: 1 });

    expect(options).toHaveLength(1);
    expect(hasMore).toBe(true);
  });

  it('returns the measure already chosen, described by its main unit', async () => {
    expect(await org.call('select.uomMeasures', { values: 'WEIGHT' })).toMatchObject({
      options: [{ value: 'WEIGHT', label: 'Weight', description: 'In kg' }],
      hasMore: false,
    });
  });
});

describe('select.uom', () => {
  it('offers the units of a measure once a property measures in it', async () => {
    const units = () => org.call('select.uom', { mode: 'units', measure: 'WEIGHT' });
    expect((await units()).options).toEqual([]);

    await org.call('org.properties.create', {
      code: 'net-weight',
      name: 'Net Weight',
      type: 'NUMBER',
      decimalPlaces: 2,
      measure: 'WEIGHT',
    });

    expect((await units()).options).toMatchObject([{ label: 'Kilogram' }]);
  });
});
