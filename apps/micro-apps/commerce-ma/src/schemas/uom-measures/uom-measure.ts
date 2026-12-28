import { z } from '@vritti/quantum-ui-native/zod';

export const uomMeasureSchema = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(1, 'Name is required')
    .max(100, 'Name must be 100 characters or fewer'),
});

export type UomMeasureFormValues = z.infer<typeof uomMeasureSchema>;
