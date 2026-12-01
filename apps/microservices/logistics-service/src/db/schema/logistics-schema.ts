import { pgSchema } from '@vritti/api-sdk/drizzle-pg-core';

export const DB_SCHEMA = 'logistics';
export const DB_MIGRATION_SCHEMA = 'logistics_migrations';
export const logisticsSchema = pgSchema(DB_SCHEMA);
