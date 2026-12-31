import type { UomDto } from '@domain/uom/dto/entity/uom.dto';
import type { UomMeasureDto } from '@domain/uom/dto/entity/uom-measure.dto';
import type { CreateUomDto } from '@domain/uom/dto/request/create-uom.dto';
import type { CreateUomMeasureDto } from '@domain/uom/dto/request/create-uom-measure.dto';
import type { UomListQueryDto } from '@domain/uom/dto/request/uom-list-query.dto';
import type { UpdateUomDto } from '@domain/uom/dto/request/update-uom.dto';
import type { UpdateUomMeasureDto } from '@domain/uom/dto/request/update-uom-measure.dto';
import type { TestOrganization } from '@test/organization';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

type Page<TRow> = { result: TRow[]; count: number };
type TableQuery = Partial<TableState>;

declare global {
  interface CommerceApis {
    'org.uom.create': { takes: CreateUomDto; answers: CreateResponseDto<UomDto> };
    'org.uom.update': { takes: UpdateUomDto; answers: SuccessResponseDto };
    'org.uom.findById': { takes: { id: string }; answers: UomDto };
    'org.uom.measureUnitsTable': { takes: { measure: string } & TableQuery; answers: Page<UomDto> };
    'org.uom.packingUnitsTable': { takes: TableQuery; answers: Page<UomDto> };
    'org.uom.list': { takes: UomListQueryDto; answers: UomDto[] };
    'org.uom.delete': { takes: { id: string }; answers: SuccessResponseDto };
    'org.uom.measures.create': { takes: CreateUomMeasureDto; answers: CreateResponseDto<UomMeasureDto> };
    'org.uom.measures.update': { takes: UpdateUomMeasureDto; answers: SuccessResponseDto };
    'org.uom.measures.findByKey': { takes: { key: string }; answers: UomMeasureDto };
    'org.uom.measures.list': { takes: { search?: string }; answers: UomMeasureDto[] };
    'org.uom.measures.delete': { takes: { id: string }; answers: SuccessResponseDto };
  }
}

export const WEIGHT = 'WEIGHT';
export const NO_SUCH_ID = '01990000-0000-7000-8000-000000000000';

// The state a units table opens with
export const FIRST_PAGE = {
  filters: { panel: [], context: [] },
  sort: [],
  search: null,
  pagination: { limit: 50, offset: 0 },
} satisfies TableQuery;

// A unit of weight the standard list does not have: 1 maund is 40 kg
export const maund = {
  kind: 'MEASURE',
  measure: WEIGHT,
  name: 'Maund',
  symbol: 'md',
  uomQty: 1,
  baseUomQty: 40,
  decimals: 3,
} as const;

// A packing unit the standard list does not have
export const respule = { kind: 'PACKING', name: 'Respule', symbol: 'resp', decimals: 0 } as const;

// The units an organization has of a measure, or its packing units, in the list's own order
export async function unitsOf(org: TestOrganization, measure?: string): Promise<UomDto[]> {
  return (await org.call('org.uom.list', { measure })).filter((unit) => unit.isOn);
}

// Adds a unit of the standard list and returns its id
export async function addStandard(org: TestOrganization, unCode: string): Promise<string> {
  const { data } = await org.call('org.uom.create', { kind: 'STANDARD', unCode });
  return data.id as string;
}

// Adds a unit of the organization's own and returns its id
export async function addOwn(org: TestOrganization, unit: CreateUomDto): Promise<string> {
  const { data } = await org.call('org.uom.create', unit);
  return data.id as string;
}

// Adds Hardness, measured in Shore, and returns its key
export async function addHardness(org: TestOrganization): Promise<string> {
  const mainUnit = { name: 'Shore', symbol: 'Sh', decimals: 0 };
  const { data } = await org.call('org.uom.measures.create', { name: 'Hardness', mainUnit });
  return data.key;
}
