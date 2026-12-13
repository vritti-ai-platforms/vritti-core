import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  BulkCreateSiteItemsDto,
  ManualBulkSiteItemDto,
  ReorderPointBulkSiteItemDto,
} from './bulk-create-site-items.dto';

const itemA = '01900000-0000-7000-8000-00000000000a';
const itemB = '01900000-0000-7000-8000-00000000000b';

// Transforms and validates a body the way the global ValidationPipe does, returning the instance and its error paths
async function check(body: unknown): Promise<{ dto: BulkCreateSiteItemsDto; failed: string[] }> {
  const dto = plainToInstance(BulkCreateSiteItemsDto, body);
  const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  const paths = (list: typeof errors, prefix: string): string[] =>
    list.flatMap((error) => {
      const path = prefix ? `${prefix}.${error.property}` : error.property;
      return error.children?.length ? paths(error.children, path) : [path];
    });
  return { dto, failed: paths(errors, '') };
}

describe('BulkCreateSiteItemsDto', () => {
  it('reads each row as its replenishment, keeping the method on the row', async () => {
    const { dto, failed } = await check({
      items: [
        { inventoryItemId: itemA, replenishment: 'MANUAL' },
        { inventoryItemId: itemB, replenishment: 'REORDER_POINT', safetyStock: 0, reorderPoint: 10, maxStock: 20 },
      ],
    });
    expect(failed).toEqual([]);
    expect(dto.items[0]).toBeInstanceOf(ManualBulkSiteItemDto);
    expect(dto.items[1]).toBeInstanceOf(ReorderPointBulkSiteItemDto);
    expect(dto.items[1]).toMatchObject({
      replenishment: 'REORDER_POINT',
      safetyStock: 0,
      reorderPoint: 10,
      maxStock: 20,
    });
  });

  it('rejects levels on a manual row', async () => {
    const { failed } = await check({
      items: [{ inventoryItemId: itemA, replenishment: 'MANUAL', safetyStock: 0, reorderPoint: 10, maxStock: 20 }],
    });
    expect(failed).toEqual(['items.0.safetyStock', 'items.0.reorderPoint', 'items.0.maxStock']);
  });

  it('requires a safety stock, a reorder point and a maximum on a reorder-point row, null for none of them', async () => {
    expect(
      (await check({ items: [{ inventoryItemId: itemA, replenishment: 'REORDER_POINT', safetyStock: null }] })).failed,
    ).toEqual(['items.0.safetyStock', 'items.0.reorderPoint', 'items.0.maxStock']);
    expect(
      (
        await check({
          items: [{ inventoryItemId: itemA, replenishment: 'REORDER_POINT', reorderPoint: 10, maxStock: 20 }],
        })
      ).failed,
    ).toEqual(['items.0.safetyStock']);
  });

  it('takes levels to 3 decimal places and none below 0', async () => {
    const { failed } = await check({
      items: [
        {
          inventoryItemId: itemA,
          replenishment: 'REORDER_POINT',
          safetyStock: -1,
          reorderPoint: 1.2345,
          maxStock: 2.5,
        },
      ],
    });
    expect(failed).toEqual(['items.0.safetyStock', 'items.0.reorderPoint']);
  });

  it('rejects an unknown replenishment, an empty list and an item sent twice', async () => {
    expect((await check({ items: [{ inventoryItemId: itemA, replenishment: 'WEEKLY' }] })).failed).toEqual([
      'items.0.replenishment',
    ]);
    expect((await check({ items: [] })).failed).toEqual(['items']);
    expect(
      (
        await check({
          items: [
            { inventoryItemId: itemA, replenishment: 'MANUAL' },
            { inventoryItemId: itemA, replenishment: 'MANUAL' },
          ],
        })
      ).failed,
    ).toEqual(['items']);
  });
});
