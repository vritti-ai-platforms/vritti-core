import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MOBILE_SCHEMA = join(__dirname, 'schema.mobile.gql');
const MOBILE_APPS = ['core-app', 'micro-apps/commerce-ma'].map((app) => join(__dirname, '../..', app, 'src'));

// Answers that only say it worked
const SAYS_ONLY_IT_WORKED = ['MutationResult', 'MessageResponse'];

// Saves that change no record the app shows
const CHANGES_NOTHING_SHOWN = ['changePassword', 'mobileLogout', 'revokeSession', 'revokeAllSessions'];

describe('Saves in the mobile app', () => {
  it('return what they changed, unless they delete it', () => {
    const [, mutations] = readFileSync(MOBILE_SCHEMA, 'utf8').match(/^type Mutation \{([^}]*)\}/m) ?? [];
    const answers = [...mutations.matchAll(/^ {2}(\w+)(?:\(.*\))?: (\w+)/gm)].map(([, name, answer]) => ({
      name,
      answer,
    }));

    const sayTooLittle = answers
      .filter(({ answer }) => SAYS_ONLY_IT_WORKED.includes(answer))
      .filter(({ name }) => !name.startsWith('delete') && !CHANGES_NOTHING_SHOWN.includes(name))
      .map(({ name }) => name);

    expect(answers.length).toBeGreaterThan(10);
    expect(sayTooLittle).toEqual([]);
  });

  it('never read their lists again', () => {
    const files = MOBILE_APPS.flatMap((app) => globSync(join(app, '**/hooks/**/*.ts')));

    const readAgain = files.filter((file) => readFileSync(file, 'utf8').includes('refetchQueries'));

    expect(files.length).toBeGreaterThan(20);
    expect(readAgain).toEqual([]);
  });
});
