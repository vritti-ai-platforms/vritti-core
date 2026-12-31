// Tests on a real Postgres (*.db-spec.ts): needs Docker, so `pnpm test` leaves them out
const { jest: base } = require('./package.json');

module.exports = {
  ...base,
  testRegex: '.*\\.db-spec\\.ts$',
  moduleNameMapper: { ...base.moduleNameMapper, '^@test/(.*)$': '<rootDir>/../test/$1' },
  setupFilesAfterEnv: ['<rootDir>/../test/matchers.ts'],
  globalSetup: '<rootDir>/../test/start-postgres.ts',
  globalTeardown: '<rootDir>/../test/stop-postgres.ts',
};
