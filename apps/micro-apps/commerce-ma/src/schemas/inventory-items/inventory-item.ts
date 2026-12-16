import { z, zodCodeField } from '@vritti/quantum-ui-native/zod';

const typeEnum = z.enum(['RAW_MATERIAL', 'SEMI_FINISHED', 'FINISHED_GOOD', 'PACKAGING', 'CONSUMABLE']);
const trackingEnum = z.enum(['QUANTITY', 'LOT', 'LOT_SERIAL', 'SERIAL']);
const pickStrategyEnum = z.enum(['NONE', 'FIFO', 'FEFO']);

const nameField = z.string().min(1, 'Name is required').max(255, 'Name is too long');
const skuField = zodCodeField({ max: 100 });
const descriptionField = z.string().max(500, 'Description is too long');
const commodityCodeField = z.string().max(20, 'Commodity code is too long');
const uuidField = z.string().min(1, 'Required').uuid('Enter a valid UUID');

// CREATE — name, sku, type, tracking, categoryId, uomId, taxClassId required;
// pickStrategy, description, commodityCode, hasMrp optional (mirrors CreateInventoryItemInput).
export const createInventoryItemSchema = z.object({
  name: nameField,
  sku: skuField,
  type: typeEnum,
  tracking: trackingEnum,
  pickStrategy: pickStrategyEnum,
  categoryId: uuidField,
  uomId: uuidField,
  taxClassId: uuidField,
  description: descriptionField,
  commodityCode: commodityCodeField,
  hasMrp: z.boolean(),
});

// UPDATE — taxClassId stays required; NO `tracking` field
// (mirrors UpdateInventoryItemInput).
export const updateInventoryItemSchema = z.object({
  name: nameField,
  sku: skuField,
  type: typeEnum,
  pickStrategy: pickStrategyEnum,
  categoryId: uuidField,
  uomId: uuidField,
  taxClassId: uuidField,
  description: descriptionField,
  commodityCode: commodityCodeField,
  hasMrp: z.boolean(),
});

export type CreateInventoryItemFormValues = z.infer<typeof createInventoryItemSchema>;
export type UpdateInventoryItemFormValues = z.infer<typeof updateInventoryItemSchema>;
