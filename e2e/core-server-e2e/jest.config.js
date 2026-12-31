module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.e2e-spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': ['@swc/jest'] },
  testEnvironment: 'node',
  globalSetup: '<rootDir>/support/start-stack.ts',
  globalTeardown: '<rootDir>/support/stop-stack.ts',
};
