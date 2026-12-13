import 'reflect-metadata';
import { DiscriminatorPipe } from '@vritti/api-sdk/decorators';
import type { BadRequestException } from '@vritti/api-sdk/exceptions';
import { CREATE_SITE_ITEM_DTOS, ManualCreateSiteItemDto, ReorderPointCreateSiteItemDto } from './create-site-item.dto';
import { ManualReplenishmentDto, REPLENISHMENT_DTOS, ReorderPointReplenishmentDto } from './replenishment.dto';

const item = '01900000-0000-7000-8000-00000000000a';
const createPipe = new DiscriminatorPipe({
  property: 'replenishment',
  subTypes: CREATE_SITE_ITEM_DTOS,
  convertTypes: false,
  label: 'Invalid Request',
});
const updatePipe = new DiscriminatorPipe({
  property: 'replenishment',
  subTypes: REPLENISHMENT_DTOS,
  convertTypes: false,
  label: 'Invalid Request',
});

// The fields a refused payload names
async function failedFields(
  pipe: { transform: (value: unknown) => Promise<object> },
  payload: unknown,
): Promise<string[]> {
  try {
    await pipe.transform(payload);
  } catch (error) {
    const { errors } = (error as BadRequestException).getResponse() as { errors: { field: string }[] };
    return errors.map(({ field }) => field);
  }
  return [];
}

describe('Single site item replenishment payloads', () => {
  it('reads an add as its replenishment, keeping the purchasing group', async () => {
    await expect(createPipe.transform({ inventoryItemId: item, replenishment: 'MANUAL' })).resolves.toBeInstanceOf(
      ManualCreateSiteItemDto,
    );
    const reorderPoint = await createPipe.transform({
      inventoryItemId: item,
      replenishment: 'REORDER_POINT',
      safetyStock: 0,
      reorderPoint: 10,
      maxStock: 20,
      purchasingGroupId: item,
    });
    expect(reorderPoint).toBeInstanceOf(ReorderPointCreateSiteItemDto);
    expect(reorderPoint).toMatchObject({ safetyStock: 0, reorderPoint: 10, maxStock: 20, purchasingGroupId: item });
  });

  it('reads an update as its replenishment', async () => {
    await expect(updatePipe.transform({ inventoryItemId: item, replenishment: 'MANUAL' })).resolves.toBeInstanceOf(
      ManualReplenishmentDto,
    );
    await expect(
      updatePipe.transform({
        inventoryItemId: item,
        replenishment: 'REORDER_POINT',
        safetyStock: 5,
        reorderPoint: 10,
        maxStock: 20,
      }),
    ).resolves.toBeInstanceOf(ReorderPointReplenishmentDto);
  });

  it('rejects levels on a manual replenishment, null ones included', async () => {
    expect(
      await failedFields(updatePipe, {
        inventoryItemId: item,
        replenishment: 'MANUAL',
        safetyStock: null,
        reorderPoint: 10,
        maxStock: 20,
      }),
    ).toEqual(['safetyStock', 'reorderPoint', 'maxStock']);
  });

  it('requires every level on a reorder point, a safety stock included', async () => {
    expect(
      await failedFields(createPipe, { inventoryItemId: item, replenishment: 'REORDER_POINT', reorderPoint: 10 }),
    ).toEqual(['safetyStock', 'maxStock']);
    expect(
      await failedFields(updatePipe, {
        inventoryItemId: item,
        replenishment: 'REORDER_POINT',
        safetyStock: null,
        reorderPoint: 10,
        maxStock: 20,
      }),
    ).toEqual(['safetyStock']);
  });

  it('rejects an unknown replenishment and a field no replenishment takes', async () => {
    expect(await failedFields(updatePipe, { inventoryItemId: item, replenishment: 'WEEKLY' })).toEqual([
      'replenishment',
    ]);
    expect(await failedFields(updatePipe, { inventoryItemId: item, replenishment: 'MANUAL', note: 'x' })).toEqual([
      'note',
    ]);
  });
});
