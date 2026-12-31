// The throwaway Postgres of a test run: every migration runs once on TEMPLATE, and each test file gets a copy of it
export const TEMPLATE = 'commerce_template';
export const OWNER = 'postgres';
export const APP_USER = 'vritti_app';
export const PASSWORD = 'test';

export function ownerUrl(database: string): string {
  const { TEST_POSTGRES_HOST: host, TEST_POSTGRES_PORT: port } = process.env;
  return `postgres://${OWNER}:${PASSWORD}@${host}:${port}/${database}`;
}
