import 'reflect-metadata';

// The problem an API answers with when it refuses, as the gateway passes it on
interface Problem {
  status: number;
  label?: string;
  detail: string;
  errors: { field: string; message: string }[];
}

// What a refusal is checked by; `field` is the one the form shows it on
interface Refusal {
  status?: number;
  label?: string;
  detail?: string;
  field?: string;
}

expect.extend({
  async toBeRefused(call: Promise<unknown>, expected: Refusal) {
    const outcome = await call.then(
      (reply) => ({ reply }),
      (problem: Problem) => ({ problem }),
    );
    if (!('problem' in outcome)) {
      return {
        pass: false,
        message: () => `Expected a refusal, but it answered ${this.utils.printReceived(outcome.reply)}`,
      };
    }
    const { status, label, detail, errors = [] } = outcome.problem;
    const { field, ...rest } = expected;
    const received = { status, label, detail, fields: errors.map((error) => error.field) };
    const wanted = { ...rest, ...(field !== undefined && { fields: [field] }) };
    return {
      pass: this.equals(received, expect.objectContaining(wanted)),
      message: () =>
        `Expected a refusal with ${this.utils.printExpected(wanted)}\nReceived ${this.utils.printReceived(received)}`,
    };
  },
});

declare global {
  namespace jest {
    interface Matchers<R> {
      // Checks that a call is refused: `await expect(org.call(…)).toBeRefused({ label, field })`
      toBeRefused(expected: Refusal): Promise<R>;
    }
  }
}
