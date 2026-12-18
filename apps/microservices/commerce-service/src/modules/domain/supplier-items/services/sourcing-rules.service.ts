import { Injectable } from '@nestjs/common';
import { FilterProcessor, timelineDays } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import {
  editRule,
  keyForPeriod,
  nextOrderChange,
  orderOn,
  placeRule,
  positionedSegments,
  previousOrderChange,
  removeRule,
  reorderOverTime,
  type TimelineChange,
} from '@vritti/api-sdk/ordering';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { formatISO } from 'date-fns';
import { type InventoryItemSourcingRule, type SourcingRule, SourcingRuleValues } from '@/db/schema';
import {
  type RuleOnTimeline,
  type SourcingRuleChangeDto,
  SourcingRuleMoveDefaultsDto,
  SourcingRuleSegmentDto,
  type SourcingRulesChangePreviewDto,
  SourcingRuleTimelineRowDto,
} from '../dto/entity/sourcing-rule-timeline.dto';
import type { AddSourcingRulesDto } from '../dto/request/add-sourcing-rules.dto';
import type { DeleteSourcingRuleDto } from '../dto/request/delete-sourcing-rule.dto';
import type { MoveSourcingRuleDto } from '../dto/request/move-sourcing-rule.dto';
import type { UpdateSourcingRuleDto } from '../dto/request/update-sourcing-rule.dto';
import { SourcingRulesDomainRepository } from '../repositories/sourcing-rules.repository';
import { type SourcingTimelineOf, SourcingTimelineRepository } from '../repositories/sourcing-timeline.repository';

// A site's sourcing rules for one of its items, kept as a timeline: each supplier has one rule at a time, a dated rule
// splits the rules of its supplier around it, and the allowed suppliers have an order (the first is the preferred one).
// Every change is built by @vritti/api-sdk/ordering and writes only the rows it changes
@Injectable()
export class SourcingRulesDomainService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly sourcingRules: SourcingRulesDomainRepository,
    private readonly timeline: SourcingTimelineRepository,
  ) {}

  // Adds a rule for each supplier over the period: allowed suppliers new to the order go last, and each supplier's
  // rules the period overlaps are cut around it
  async create(dto: AddSourcingRulesDto, siteId: string): Promise<SuccessResponseDto> {
    SourcingRulesDomainService.assertPeriod(dto.validFrom, dto.validTo);
    const supplierIds = _.uniq(dto.supplierIds);
    await this.requireSuppliersSellingItem(dto.inventoryItemId, supplierIds);
    await this.assertSiteNotAmong(siteId, supplierIds);
    await this.database.runInTransaction(async () => {
      const rules = await this.sourcingRules.findOfItemAtSite(dto.inventoryItemId, siteId, { lock: true });
      await this.write(dto.inventoryItemId, SourcingRulesDomainService.addChange(rules, dto));
    });
    return {
      success: true,
      message: `${dto.rule === SourcingRuleValues.ALLOWED ? 'Allowed' : 'Blocked'} ${pluralize('supplier', supplierIds.length, true)}.`,
    };
  }

  // Changes one rule's rule or period; the supplier's other rules it now overlaps are cut around it
  async update(dto: UpdateSourcingRuleDto, siteId: string): Promise<SuccessResponseDto> {
    SourcingRulesDomainService.assertPeriod(dto.validFrom, dto.validTo);
    await this.database.runInTransaction(async () => {
      const rules = await this.sourcingRules.findOfItemAtSite(dto.inventoryItemId, siteId, { lock: true });
      await this.write(dto.inventoryItemId, SourcingRulesDomainService.updateChange(rules, dto));
    });
    return { success: true, message: 'Sourcing rule saved.' };
  }

  // Puts a supplier right before or right after another in the item's order, from a day until a day; only the moved
  // supplier's rules change
  async move(dto: MoveSourcingRuleDto, siteId: string): Promise<SuccessResponseDto> {
    SourcingRulesDomainService.assertPeriod(dto.from, dto.until);
    await this.database.runInTransaction(async () => {
      const rules = await this.sourcingRules.findOfItemAtSite(dto.inventoryItemId, siteId, { lock: true });
      await this.write(dto.inventoryItemId, SourcingRulesDomainService.moveChange(rules, dto));
    });
    return { success: true, message: 'Order changed.' };
  }

  // Returns one page of a sourcing timeline at the site: an item's (a row per supplier that sells it or has a rule for
  // it there) or a supplier's (a row per item it sells that the site carries, or has a rule for there); each row is one
  // supplier's rules for one item, read with its place in that item's order on the as-of day
  async findTimelineForTable(
    of: SourcingTimelineOf,
    siteId: string,
    state: TableState,
  ): Promise<{ result: SourcingRuleTimelineRowDto[]; count: number }> {
    const shown = timelineDays(state.filters.context, SourcingRulesDomainService.today());
    const standing = this.timeline.standingOn(siteId, shown.asOf);
    const fieldMap = this.timeline.fieldMap(standing);
    const [sort] = state.sort;
    const { result, count } = await this.timeline.findForTable({
      of,
      siteId,
      standing,
      where: and(
        FilterProcessor.buildWhere(state.filters.panel, fieldMap),
        FilterProcessor.buildSearch(state.search, fieldMap),
      ),
      orderBy:
        !sort || sort.field === 'position'
          ? this.timeline.positionOrder(standing, sort?.direction ?? 'asc')
          : FilterProcessor.buildOrderBy([sort], fieldMap),
      limit: state.pagination.limit,
      offset: state.pagination.offset,
    });
    // a supplier's place is read among all of its item's rules, so the page's items bring every supplier's
    const rows = await this.sourcingRules.findOfItemsAtSite(_.uniq(_.map(result, 'inventoryItemId')), siteId, shown);
    const rulesByItem = _.mapValues(_.groupBy(rows, 'inventoryItemId'), (itemRows) =>
      SourcingRulesDomainService.onTimeline(itemRows),
    );
    return {
      result: result.map((row) =>
        SourcingRuleTimelineRowDto.from(
          row,
          positionedSegments(rulesByItem[row.inventoryItemId] ?? [], row.supplierId).map((segment) =>
            SourcingRuleSegmentDto.from(segment),
          ),
        ),
      ),
      count,
    };
  }

  // What adding the rules would do: each supplier whose rules or place in the order it changes, before and after
  async findAddPreview(dto: AddSourcingRulesDto, siteId: string): Promise<SourcingRulesChangePreviewDto> {
    SourcingRulesDomainService.assertPeriod(dto.validFrom, dto.validTo);
    const [rules, notOrderable] = await Promise.all([
      this.sourcingRules.findOfItemAtSite(dto.inventoryItemId, siteId),
      dto.rule === SourcingRuleValues.ALLOWED ? this.sourcingRules.findNotOrderableAtSite(_.uniq(dto.supplierIds)) : [],
    ]);
    return this.preview(
      dto.inventoryItemId,
      siteId,
      rules,
      SourcingRulesDomainService.addChange(rules, dto),
      notOrderable,
    );
  }

  // What changing one rule would do
  async findUpdatePreview(dto: UpdateSourcingRuleDto, siteId: string): Promise<SourcingRulesChangePreviewDto> {
    SourcingRulesDomainService.assertPeriod(dto.validFrom, dto.validTo);
    const rules = await this.sourcingRules.findOfItemAtSite(dto.inventoryItemId, siteId);
    return this.preview(dto.inventoryItemId, siteId, rules, SourcingRulesDomainService.updateChange(rules, dto), []);
  }

  // What moving a supplier in the order would do
  async findMovePreview(dto: MoveSourcingRuleDto, siteId: string): Promise<SourcingRulesChangePreviewDto> {
    SourcingRulesDomainService.assertPeriod(dto.from, dto.until);
    const rules = await this.sourcingRules.findOfItemAtSite(dto.inventoryItemId, siteId);
    return this.preview(dto.inventoryItemId, siteId, rules, SourcingRulesDomainService.moveChange(rules, dto), []);
  }

  // Where a move dragged on a day applies by default: the stretch the order holds for — from the day it last changed
  // until the day before it next changes — so a drag reorders that order wherever it holds, splitting nothing it need
  // not, and never undoes an earlier or later change
  async findMoveDefaults(inventoryItemId: string, siteId: string, on: string): Promise<SourcingRuleMoveDefaultsDto> {
    const rules = SourcingRulesDomainService.onTimeline(
      await this.sourcingRules.findOfItemAtSite(inventoryItemId, siteId),
    );
    const dto = new SourcingRuleMoveDefaultsDto();
    dto.from = previousOrderChange(rules, on);
    dto.until = nextOrderChange(rules, on);
    return dto;
  }

  // Removes a rule: its period is left with no rule for its supplier; the others close up in the order by themselves
  async delete(dto: DeleteSourcingRuleDto, siteId: string): Promise<SuccessResponseDto> {
    await this.database.runInTransaction(async () => {
      const rules = SourcingRulesDomainService.onTimeline(
        await this.sourcingRules.findOfItemAtSite(dto.inventoryItemId, siteId, { lock: true }),
      );
      SourcingRulesDomainService.requireRule(rules, dto.id);
      await this.write(dto.inventoryItemId, removeRule(rules, dto.id));
    });
    return { success: true, message: 'Sourcing rule removed.' };
  }

  // Writes a change: its deletes, then the rules it shortens or re-keys, then the rules it adds (the timeline's
  // exclusion constraints are checked at commit, on the rules as they then stand)
  private async write(inventoryItemId: string, change: TimelineChange<RuleOnTimeline>): Promise<void> {
    await this.sourcingRules.deleteRules(change.deletes);
    for (const rule of change.updates) {
      await this.sourcingRules.updateRule(rule.id, SourcingRulesDomainService.columnsOf(rule));
    }
    await this.sourcingRules.insertRules(
      change.inserts.map((rule) => ({
        inventoryItemId,
        supplierId: rule.ownerId,
        ...SourcingRulesDomainService.columnsOf(rule),
      })),
    );
  }

  // A change's preview: every supplier whose drawn timeline differs, before and after
  private async preview(
    inventoryItemId: string,
    siteId: string,
    rows: InventoryItemSourcingRule[],
    change: TimelineChange<RuleOnTimeline>,
    notOrderable: { supplierName: string }[],
  ): Promise<SourcingRulesChangePreviewDto> {
    const before = SourcingRulesDomainService.onTimeline(rows);
    const { result: suppliers } = await this.timeline.findForTable({
      of: { inventoryItemId },
      siteId,
      standing: this.timeline.standingOn(siteId, SourcingRulesDomainService.today()),
      orderBy: [],
    });
    const changes: SourcingRuleChangeDto[] = [];
    for (const supplier of suppliers) {
      const was = positionedSegments(before, supplier.supplierId).map((segment) =>
        SourcingRuleSegmentDto.from(segment),
      );
      const is = positionedSegments(change.rules, supplier.supplierId).map((segment) =>
        SourcingRuleSegmentDto.from(segment),
      );
      if (!SourcingRulesDomainService.drawnAlike(was, is)) {
        changes.push({ supplierId: supplier.supplierId, supplierName: supplier.supplierName, before: was, after: is });
      }
    }
    return { changes, notOrderableSupplierNames: _.map(notOrderable, 'supplierName') };
  }

  // Refuses a supplier that does not sell the item to the request's site: one of our sites in its legal entity must carry
  // it, any other supplier needs a supplier item for the unit, price and lead time an order through it takes
  private async requireSuppliersSellingItem(inventoryItemId: string, supplierIds: string[]): Promise<void> {
    const selling = await this.sourcingRules.findSuppliersSellingItem(inventoryItemId, supplierIds);
    if (selling.length === supplierIds.length) return;
    throw new BadRequestException({
      label: "Supplier Doesn't Sell the Item",
      detail:
        'Pick suppliers that have a supplier item for this item, or sites of ours in this legal entity that carry it.',
      errors: [{ field: 'supplierIds', message: "Doesn't sell this item" }],
    });
  }

  // Refuses the site's own internal supplier among a rule's suppliers: a site never supplies itself
  private async assertSiteNotAmong(siteId: string, supplierIds: string[]): Promise<void> {
    if (!(await this.sourcingRules.isSiteAmong(siteId, supplierIds))) return;
    throw new BadRequestException({
      label: "A Site Doesn't Supply Itself",
      detail: 'This site is one of the suppliers picked; pick other suppliers or other sites of ours.',
      errors: [{ field: 'supplierIds', message: 'The site itself' }],
    });
  }

  // The change adding the rules makes: each supplier in turn, so a second newcomer goes after the first
  private static addChange(
    rows: InventoryItemSourcingRule[],
    dto: AddSourcingRulesDto,
  ): TimelineChange<RuleOnTimeline> {
    const from = dto.validFrom ?? null;
    const to = dto.validTo ?? null;
    let rules = SourcingRulesDomainService.onTimeline(rows);
    const total: TimelineChange<RuleOnTimeline> = { rules, inserts: [], updates: [], deletes: [] };
    for (const supplierId of _.uniq(dto.supplierIds)) {
      const key = dto.rule === SourcingRuleValues.ALLOWED ? keyForPeriod(rules, supplierId, from, to) : null;
      const change = placeRule(rules, SourcingRulesDomainService.newRule(supplierId, dto.rule, key, from, to));
      rules = change.rules;
      // a step changes only its own supplier's rules; an earlier step's new rules (no id yet) are not this step's
      total.inserts.push(...change.inserts.filter((rule) => rule.ownerId === supplierId));
      total.updates.push(...change.updates);
      total.deletes.push(...change.deletes);
    }
    total.rules = rules;
    return total;
  }

  // The change editing one rule makes: an allowed rule keeps its place, one becoming allowed goes where the supplier
  // already stands in the period, else last
  private static updateChange(
    rows: InventoryItemSourcingRule[],
    dto: UpdateSourcingRuleDto,
  ): TimelineChange<RuleOnTimeline> {
    const rules = SourcingRulesDomainService.onTimeline(rows);
    const target = SourcingRulesDomainService.requireRule(rules, dto.id);
    const from = dto.validFrom ?? null;
    const to = dto.validTo ?? null;
    const others = rules.filter((rule) => rule.id !== dto.id);
    const key =
      dto.rule !== SourcingRuleValues.ALLOWED ? null : (target.key ?? keyForPeriod(others, target.ownerId, from, to));
    return editRule(rules, dto.id, { ...target, kind: dto.rule, key, from, to });
  }

  // The change a move makes; both suppliers need a place in the order on the day it starts
  private static moveChange(
    rows: InventoryItemSourcingRule[],
    dto: MoveSourcingRuleDto,
  ): TimelineChange<RuleOnTimeline> {
    const rules = SourcingRulesDomainService.onTimeline(rows);
    if (dto.supplierId === dto.anchorSupplierId) {
      throw new BadRequestException('A supplier cannot be moved next to itself.');
    }
    // both suppliers need a place in the order the move starts from: its first day, else (no start) its last, else today
    const order = orderOn(rules, dto.from ?? dto.until ?? SourcingRulesDomainService.today());
    if (!order.includes(dto.supplierId) || !order.includes(dto.anchorSupplierId)) {
      throw new BadRequestException({
        label: 'Not in the Order',
        detail: 'Only suppliers allowed when the move starts have a place in the order.',
      });
    }
    return reorderOverTime(rules, {
      ownerId: dto.supplierId,
      anchorOwnerId: dto.anchorSupplierId,
      type: dto.type,
      from: dto.from ?? null,
      until: dto.until ?? null,
    });
  }

  // The rules as the ordering timeline sees them: owner = supplier, kind = rule, key = order key
  private static onTimeline(rows: InventoryItemSourcingRule[]): RuleOnTimeline[] {
    return rows.map((row) => ({
      id: row.id,
      ownerId: row.supplierId,
      kind: row.rule,
      key: row.sortKey,
      from: row.validFrom,
      to: row.validTo,
    }));
  }

  // A rule a change creates (no id until it is inserted)
  private static newRule(
    supplierId: string,
    rule: SourcingRule,
    key: string | null,
    from: string | null,
    to: string | null,
  ): RuleOnTimeline {
    return { id: '', ownerId: supplierId, kind: rule, key, from, to };
  }

  // The columns a timeline rule writes
  private static columnsOf(rule: RuleOnTimeline) {
    return {
      rule: rule.kind,
      sortKey: rule.key,
      validFrom: rule.from,
      validTo: rule.to,
    };
  }

  // The rule among the item's at the site, refusing one that is not
  private static requireRule(rules: RuleOnTimeline[], id: string): RuleOnTimeline {
    const rule = rules.find((candidate) => candidate.id === id);
    if (!rule) throw new NotFoundException('Sourcing rule not found.');
    return rule;
  }

  // Rejects a period that ends before it starts
  private static assertPeriod(from: string | null | undefined, to: string | null | undefined): void {
    if (!from || !to || to >= from) return;
    throw new BadRequestException({
      label: 'Invalid Validity',
      detail: 'A sourcing rule cannot end before it starts.',
      errors: [{ field: 'validTo', message: 'Before the start date' }],
    });
  }

  // Today's date as an ISO calendar day, the as-of day of a timeline that names none
  private static today(): string {
    return formatISO(new Date(), { representation: 'date' });
  }

  // Whether two drawn timelines are the same
  private static drawnAlike(a: SourcingRuleSegmentDto[], b: SourcingRuleSegmentDto[]): boolean {
    const shape = (segments: SourcingRuleSegmentDto[]) =>
      segments.map((segment) => `${segment.rule}|${segment.position}|${segment.from}|${segment.to}`).join(';');
    return shape(a) === shape(b);
  }
}
