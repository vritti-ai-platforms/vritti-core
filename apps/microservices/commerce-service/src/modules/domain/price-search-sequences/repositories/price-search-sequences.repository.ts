import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { eq, getColumns, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type PriceSearchSequence,
  type PriceSearchWhat,
  type PriceSearchWho,
  priceElements,
  priceSearchSequenceSteps,
  priceSearchSequences,
} from '@/db/schema';

export interface PriceSearchStepRow {
  who: PriceSearchWho;
  what: PriceSearchWhat;
}

export type PriceSearchSequenceRow = PriceSearchSequence & {
  steps: PriceSearchStepRow[];
  elementCount: number;
};

@Injectable()
export class PriceSearchSequencesDomainRepository extends PrimaryBaseRepository<typeof priceSearchSequences> {
  constructor(database: PrimaryDatabaseService) {
    super(database, priceSearchSequences);
  }

  // Replaces a sequence's steps with the given ones, in the given order
  async replaceSteps(sequenceId: string, steps: PriceSearchStepRow[]): Promise<void> {
    await this.db
      .delete(priceSearchSequenceSteps)
      .where(eq(priceSearchSequenceSteps.priceSearchSequenceId, sequenceId));
    await this.db.insert(priceSearchSequenceSteps).values(
      steps.map((step, index) => ({
        priceSearchSequenceId: sequenceId,
        sortOrder: index,
        who: step.who,
        what: step.what,
      })),
    );
  }

  async findDetailById(id: string): Promise<PriceSearchSequenceRow | undefined> {
    const steps = this.stepsOf();
    return this.findById<PriceSearchSequenceRow>(id, {
      select: this.selection(steps),
      joins: [{ table: steps, on: undefined, lateral: true }],
    });
  }

  findForTable(options: {
    where?: SQL;
    orderBy?: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PriceSearchSequenceRow[]; count: number }> {
    const steps = this.stepsOf();
    return this.findAllAndCount<PriceSearchSequenceRow>({
      select: this.selection(steps),
      joins: [{ table: steps, on: undefined, lateral: true }],
      ...options,
    });
  }

  // The id of the search sequence holding a code, when one does
  async findIdByCode(code: string): Promise<string | undefined> {
    const [row] = await this.db
      .select({ id: priceSearchSequences.id })
      .from(priceSearchSequences)
      .where(eq(priceSearchSequences.code, code))
      .limit(1);
    return row?.id;
  }

  // Reports which of the two unique keys another sequence already holds, in one pass
  async findConflicts(
    name: string,
    code: string | undefined,
    excludeId?: string,
  ): Promise<{ nameTaken: boolean; codeTaken: boolean }> {
    const other = excludeId ? sql`${priceSearchSequences.id} <> ${excludeId}` : sql`true`;
    const nameMatch = sql`lower(${priceSearchSequences.name}) = lower(${name})`;
    const codeMatch = code ? sql`${priceSearchSequences.code} = ${code}` : sql`false`;

    const [row] = await this.db
      .select({
        nameTaken: sql<boolean>`coalesce(bool_or(${nameMatch}), false)`,
        codeTaken: sql<boolean>`coalesce(bool_or(${codeMatch}), false)`,
      })
      .from(priceSearchSequences)
      .where(sql`${other} and (${nameMatch} or ${codeMatch})`);

    return row ?? { nameTaken: false, codeTaken: false };
  }

  private selection(steps: ReturnType<PriceSearchSequencesDomainRepository['stepsOf']>) {
    return {
      ...getColumns(priceSearchSequences),
      steps: steps.steps,
      elementCount: this.db.$count(priceElements, eq(priceElements.priceSearchSequenceId, priceSearchSequences.id)),
    };
  }

  // A sequence's steps in search order, as one JSON array per sequence
  private stepsOf() {
    return this.db
      .select({
        steps: sql<PriceSearchStepRow[]>`coalesce(json_agg(json_build_object(
          'who', ${priceSearchSequenceSteps.who},
          'what', ${priceSearchSequenceSteps.what}
        ) order by ${priceSearchSequenceSteps.sortOrder}), '[]'::json)`.as('steps'),
      })
      .from(priceSearchSequenceSteps)
      .where(eq(priceSearchSequenceSteps.priceSearchSequenceId, priceSearchSequences.id))
      .as('sequence_steps');
  }
}
