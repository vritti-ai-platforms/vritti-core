import 'reflect-metadata';
import { DiscriminatorPipe } from '@vritti/api-sdk/decorators';
import type { BadRequestException } from '@vritti/api-sdk/exceptions';
import { CREATE_SITE_ITEM_DTOS, ReorderPointCreateSiteItemDto } from './create-site-item.dto';
import { ManualReplenishmentDto, REPLENISHMENT_DTOS } from './replenishment.dto';

const createPipe = new DiscriminatorPipe({
  property: 'replenishment',
  subTypes: CREATE_SITE_ITEM_DTOS,
  convertTypes: true,
  label: 'Invalid Request',
});
const updatePipe = new DiscriminatorPipe({
  property: 'replenishment',
  subTypes: REPLENISHMENT_DTOS,
  convertTypes: true,
  label: 'Invalid Request',
});

// The fields a refused body names
async function failedFields(
  pipe: { transform: (value: unknown) => Promise<object> },
  body: unknown,
): Promise<string[]> {
  try {
    await pipe.transform(body);
  } catch (error) {
    const { errors } = (error as BadRequestException).getResponse() as { errors: { field: string }[] };
    return errors.map(({ field }) => field);
  }
  return [];
}

describe('Site item replenishment bodies', () => {
  it('reads a body as its replenishment', async () => {
    await expect(updatePipe.transform({ replenishment: 'MANUAL' })).resolves.toBeInstanceOf(ManualReplenishmentDto);
    const body = await createPipe.transform({
      replenishment: 'REORDER_POINT',
      safetyStock: 0,
      reorderPoint: 10,
      maxStock: 20,
    });
    expect(body).toBeInstanceOf(ReorderPointCreateSiteItemDto);
    expect(body).toMatchObject({ safetyStock: 0, reorderPoint: 10, maxStock: 20 });
  });

  it('rejects levels on a manual body and requires every level on a reorder point', async () => {
    expect(await failedFields(createPipe, { replenishment: 'MANUAL', reorderPoint: 10 })).toEqual(['reorderPoint']);
    expect(await failedFields(updatePipe, { replenishment: 'REORDER_POINT', reorderPoint: 10, maxStock: 20 })).toEqual([
      'safetyStock',
    ]);
    expect(
      await failedFields(updatePipe, {
        replenishment: 'REORDER_POINT',
        safetyStock: 1.2345,
        reorderPoint: 10,
        maxStock: 20,
      }),
    ).toEqual(['safetyStock']);
  });

  it('rejects an unknown replenishment', async () => {
    expect(await failedFields(updatePipe, { replenishment: 'WEEKLY' })).toEqual(['replenishment']);
  });
});
