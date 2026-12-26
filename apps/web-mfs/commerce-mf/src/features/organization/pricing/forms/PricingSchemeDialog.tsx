import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Checkbox } from '@vritti/quantum-ui/Checkbox';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Select } from '@vritti/quantum-ui/Select';
import { SortableDragHandle, SortableItem, SortableList } from '@vritti/quantum-ui/Sortable';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useCreatePricingScheme, useUpdatePricingScheme } from '@/hooks/organization/pricing';
import {
  type CreatePricingSchemeFormData,
  type CreatePricingSchemeFormInput,
  createPricingSchemeSchema,
  isPercentCalculation,
  MAX_PRICING_SCHEME_EXCLUSIONS,
  PRICE_ELEMENT_KIND_LABEL,
  PRICING_SCHEME_STEP_GAP,
  PriceCalculationValues,
  PriceElementKindValues,
  PriceExclusionProcedureValues,
  PriceScaleBasisValues,
  type PricingSchemeData,
  type PricingSchemeExclusionFormRow,
  type PricingSchemeExclusionPayload,
  type PricingSchemeStepFormRow,
  PricingSchemeStepKindValues,
  type PricingSchemeStepPayload,
  priceExclusionProcedureOptions,
  TWO_GROUP_EXCLUSION_PROCEDURES,
  type UpdatePricingSchemeFormData,
  type UpdatePricingSchemeFormInput,
  updatePricingSchemeSchema,
} from '@/schemas/pricing';
import { type PriceElementOption, PriceElementSelector } from '@/selectors/price-element';
import { PriceExclusionGroupSelector } from '@/selectors/price-exclusion-group';

interface DialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

const NO_FLAGS = { isManual: false, isRequired: false, isStatistical: false };

// The step number the server stores for a row comes from where it sits: 10, 20, 30…; it is never shown
const stepNumberAt = (index: number) => (index + 1) * PRICING_SCHEME_STEP_GAP;

const elementRow = (): PricingSchemeStepFormRow => ({
  key: crypto.randomUUID(),
  kind: PricingSchemeStepKindValues.ELEMENT,
  isPercent: false,
  isIncluded: false,
  isValueScaled: false,
  ...NO_FLAGS,
});

const subtotalRow = (): PricingSchemeStepFormRow => ({
  key: crypto.randomUUID(),
  kind: PricingSchemeStepKindValues.SUBTOTAL,
  isPercent: false,
  isIncluded: false,
  isValueScaled: false,
  ...NO_FLAGS,
  label: '',
});

// What a row is called on screen: its price element's name or its subtotal's label; nothing until it has one
function rowName(row: PricingSchemeStepFormRow) {
  return row.kind === PricingSchemeStepKindValues.SUBTOTAL ? row.label : row.priceElementName;
}

// The named rows from one position up to a row, as lines it can be taken of; a name used again is told apart by its
// count among all the rows above
function rowOptions(rows: PricingSchemeStepFormRow[], index: number, startAt = 0) {
  const seen = new Map<string, number>();
  return rows.slice(0, index).flatMap((row, position) => {
    const name = rowName(row);
    if (!name) return [];
    const earlier = seen.get(name);
    const count = earlier === undefined ? 1 : earlier + 1;
    seen.set(name, count);
    if (position < startAt) return [];
    return [{ value: row.key, label: count === 1 ? name : `${name} (${count})` }];
  });
}

// Where a row's range starts and ends among the rows above it; -1 for an end it does not name
function rangeOf(rows: PricingSchemeStepFormRow[], index: number) {
  const above = rows.slice(0, index);
  const row = rows[index];
  return {
    fromIndex: row?.fromKey ? above.findIndex((earlier) => earlier.key === row.fromKey) : -1,
    toIndex: row?.toKey ? above.findIndex((earlier) => earlier.key === row.toKey) : -1,
  };
}

// What kind of line a row is; nothing until its element is picked
function rowType(row: PricingSchemeStepFormRow) {
  if (row.kind === PricingSchemeStepKindValues.SUBTOTAL) return 'Subtotal';
  return row.priceElementKind ? PRICE_ELEMENT_KIND_LABEL[row.priceElementKind] : undefined;
}

const RowTypeBadge: React.FC<{ row: PricingSchemeStepFormRow | undefined }> = ({ row }) => {
  const type = row ? rowType(row) : undefined;
  if (!type || !row) return null;
  return <Badge variant={row.kind === PricingSchemeStepKindValues.SUBTOTAL ? 'secondary' : 'outline'}>{type}</Badge>;
};

// The made-up figures the example runs the lines with
const EXAMPLE_PRICE = 100;
const EXAMPLE_PERCENT = 10;
const EXAMPLE_AMOUNT = 5;

interface ExampleLine {
  key: string;
  name: string;
  type: string;
  // What the line adds; null for a subtotal, which adds nothing
  value: number | null;
  // The price so far after the line; for a subtotal, the figure it holds
  total: number;
  // True for a price a later price takes the place of
  isReplaced: boolean;
  // True for a line shown for information only
  isStatistical: boolean;
  // True for a line that waits to be entered by hand, so the example gives it nothing
  isManual: boolean;
  // True for a tax that is already inside the price
  isIncluded: boolean;
}

// Runs the rows the way the price engine does, with the example figures: a later price takes the place of an earlier
// one; a line for information only is shown but not added; a line entered by hand gets nothing; one line named gives that line's value, a range gives its price elements added together. It stops at the
// first row that is not filled in yet
function exampleLines(rows: PricingSchemeStepFormRow[]): ExampleLine[] {
  const lines: ExampleLine[] = [];
  let total = 0;
  let activePrice: ExampleLine | undefined;
  const taken = (index: number): number | undefined => {
    const { fromIndex, toIndex } = rangeOf(rows, index);
    if (fromIndex < 0 || fromIndex >= lines.length) return undefined;
    if (toIndex <= fromIndex) {
      const single = lines[fromIndex];
      return single.value === null ? single.total : single.isReplaced ? 0 : single.value;
    }
    return lines
      .slice(fromIndex, toIndex + 1)
      .reduce((sum, line) => (line.value === null || line.isReplaced ? sum : sum + line.value), 0);
  };
  for (const [index, row] of rows.entries()) {
    const name = rowName(row);
    const type = rowType(row);
    if (!name || !type) break;
    if (row.kind === PricingSchemeStepKindValues.SUBTOTAL) {
      const ranged = taken(index);
      lines.push({
        key: row.key,
        name,
        type,
        value: null,
        total: ranged === undefined ? total : ranged,
        isReplaced: false,
        isStatistical: false,
        isManual: false,
        isIncluded: false,
      });
      continue;
    }
    if (row.isManual) {
      lines.push({
        key: row.key,
        name,
        type,
        value: 0,
        total,
        isReplaced: false,
        isStatistical: false,
        isManual: true,
        isIncluded: false,
      });
      continue;
    }
    const sign = row.priceElementKind === PriceElementKindValues.DISCOUNT ? -1 : 1;
    let amount = row.priceElementKind === PriceElementKindValues.PRICE ? EXAMPLE_PRICE : EXAMPLE_AMOUNT;
    if (row.isPercent) {
      const basis = taken(index);
      if (basis === undefined) break;
      // A percent on top is that percent of the basis; one included is the part of the basis it makes up
      amount = row.isIncluded
        ? Math.round((basis * EXAMPLE_PERCENT * 100) / (100 + EXAMPLE_PERCENT)) / 100
        : Math.round(basis * EXAMPLE_PERCENT) / 100;
    }
    const value = sign * amount;
    const isPrice = !row.isStatistical && row.priceElementKind === PriceElementKindValues.PRICE;
    if (isPrice && activePrice?.value) {
      total -= activePrice.value;
      activePrice.isReplaced = true;
    }
    // A tax already inside the price is shown but adds nothing more
    if (!row.isStatistical && !row.isIncluded) total = Math.round((total + value) * 100) / 100;
    const line: ExampleLine = {
      key: row.key,
      name,
      type,
      value,
      total,
      isReplaced: false,
      isStatistical: row.isStatistical,
      isManual: false,
      isIncluded: row.isIncluded,
    };
    lines.push(line);
    if (isPrice) activePrice = line;
  }
  return lines;
}

// What the example says beside a line's name: its type, or why it does not count
function exampleNote(line: ExampleLine) {
  if (line.isReplaced) return 'replaced by a later price';
  if (line.isManual) return `${line.type}, entered by hand`;
  if (line.isStatistical) return `${line.type}, for information only`;
  if (line.isIncluded) return `${line.type}, already inside the price`;
  return line.type;
}

function exampleValueClass(line: ExampleLine) {
  if (line.isReplaced) return 'text-muted-foreground line-through';
  return line.isStatistical || line.isIncluded ? 'text-muted-foreground' : '';
}

// A worked example under the rows, so the effect of each line and of their order is visible while the scheme is built
const SchemeExample: React.FC<{ rows: PricingSchemeStepFormRow[] }> = ({ rows }) => {
  const fmt = useFormatters();
  const lines = exampleLines(rows);
  if (lines.length === 0) return null;
  const signed = (value: number) => `${value > 0 ? '+' : ''}${fmt.number(value).primary}`;
  return (
    <div className="space-y-2 rounded-lg border border-dashed bg-muted/30 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Typography variant="body2" className="font-medium">
          Example
        </Typography>
        <span className="text-xs text-muted-foreground">
          Every price taken as {fmt.number(EXAMPLE_PRICE).primary}, every percent as{' '}
          {fmt.number(EXAMPLE_PERCENT).primary}%, every fixed discount or surcharge as{' '}
          {fmt.number(EXAMPLE_AMOUNT).primary}
        </span>
      </div>
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-6 gap-y-1 text-sm">
        <span className="text-xs font-medium text-muted-foreground">Line</span>
        <span className="text-right text-xs font-medium text-muted-foreground">Adds</span>
        <span className="text-right text-xs font-medium text-muted-foreground">Price So Far</span>
        {lines.map((line) => (
          <div key={line.key} className="contents">
            <span className={line.value === null ? 'font-medium' : undefined}>
              <span className={line.isReplaced ? 'line-through' : undefined}>{line.name}</span>{' '}
              <span className="text-xs text-muted-foreground">· {exampleNote(line)}</span>
            </span>
            <span className={`text-right font-mono ${exampleValueClass(line)}`}>
              {line.value === null || line.isManual ? '' : signed(line.value)}
            </span>
            <span className={`text-right font-mono ${line.value === null ? 'font-medium' : ''}`}>
              {fmt.number(line.total).primary}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// The steps as the server takes them: numbered by position, a range naming the numbers of the rows it runs from and to
function stepsPayload(rows: PricingSchemeStepFormRow[]): PricingSchemeStepPayload[] {
  return rows.map((row, index) => {
    const { fromIndex, toIndex } = rangeOf(rows, index);
    const isSubtotal = row.kind === PricingSchemeStepKindValues.SUBTOTAL;
    const hasRange = fromIndex >= 0 && (isSubtotal || row.isPercent || row.isValueScaled);
    const range = {
      ...(hasRange ? { fromStepNumber: stepNumberAt(fromIndex) } : {}),
      ...(hasRange && toIndex > fromIndex ? { toStepNumber: stepNumberAt(toIndex) } : {}),
    };
    if (isSubtotal) return { stepNumber: stepNumberAt(index), kind: row.kind, label: row.label, ...range, ...NO_FLAGS };
    return {
      stepNumber: stepNumberAt(index),
      kind: row.kind,
      priceElementId: row.priceElementId,
      ...range,
      isManual: row.isManual,
      isRequired: row.isRequired,
      isStatistical: row.isStatistical,
    };
  });
}

// Whether a rule row sets two groups against each other, so it takes a second group
function isTwoGroupRule(row: PricingSchemeExclusionFormRow | undefined) {
  return row !== undefined && TWO_GROUP_EXCLUSION_PROCEDURES.includes(row.procedure);
}

// The exclusion rules as the server takes them: a second group only where the procedure sets two against each other
function exclusionsPayload(rows: PricingSchemeExclusionFormRow[]): PricingSchemeExclusionPayload[] {
  return rows.flatMap<PricingSchemeExclusionPayload>((row) => {
    if (!row.priceExclusionGroupId) return [];
    const second = TWO_GROUP_EXCLUSION_PROCEDURES.includes(row.procedure) ? row.secondPriceExclusionGroupId : undefined;
    return [
      {
        procedure: row.procedure,
        priceExclusionGroupId: row.priceExclusionGroupId,
        ...(second ? { secondPriceExclusionGroupId: second } : {}),
      },
    ];
  });
}

// A saved scheme's steps as form rows, each range pointing at the rows it runs from and to
function rowsOf(scheme: PricingSchemeData): PricingSchemeStepFormRow[] {
  const keys = new Map(scheme.steps.map((step) => [step.stepNumber, crypto.randomUUID()]));
  return scheme.steps.flatMap<PricingSchemeStepFormRow>((step) => {
    const key = keys.get(step.stepNumber);
    if (!key) return [];
    const range = {
      ...(step.fromStepNumber ? { fromKey: keys.get(step.fromStepNumber) } : {}),
      ...(step.toStepNumber ? { toKey: keys.get(step.toStepNumber) } : {}),
    };
    if (step.kind === PricingSchemeStepKindValues.SUBTOTAL) {
      return [
        {
          key,
          kind: step.kind,
          isPercent: false,
          isIncluded: false,
          isValueScaled: false,
          ...NO_FLAGS,
          ...(step.label ? { label: step.label } : {}),
          ...range,
        },
      ];
    }
    return [
      {
        key,
        kind: step.kind,
        isPercent: step.priceElementCalculation !== null && isPercentCalculation(step.priceElementCalculation),
        isIncluded: step.priceElementCalculation === PriceCalculationValues.PERCENT_INCLUDED,
        isValueScaled:
          step.priceElementCalculation !== null &&
          !isPercentCalculation(step.priceElementCalculation) &&
          step.priceElementScaleBasis === PriceScaleBasisValues.VALUE,
        ...(step.priceElementId ? { priceElementId: step.priceElementId } : {}),
        ...(step.priceElementName ? { priceElementName: step.priceElementName } : {}),
        ...(step.priceElementKind ? { priceElementKind: step.priceElementKind } : {}),
        isManual: step.isManual,
        isRequired: step.isRequired,
        isStatistical: step.isStatistical,
        ...range,
      },
    ];
  });
}

export const AddPricingSchemeDialog: React.FC<DialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreatePricingSchemeFormInput, unknown, CreatePricingSchemeFormData>({
    resolver: zodResolver(createPricingSchemeSchema),
    defaultValues: { code: '', name: '', steps: [elementRow()], exclusions: [] },
  });
  const createMutation = useCreatePricingScheme({ onSuccess });
  const steps = useFieldArray({ control: form.control, name: 'steps' });
  const rows = useWatch({ control: form.control, name: 'steps' });
  const exclusions = useFieldArray({ control: form.control, name: 'exclusions' });
  const exclusionRows = useWatch({ control: form.control, name: 'exclusions' });

  // Reorders the step rows by drag, keeping each row's live values
  const handleReorder = (reordered: typeof steps.fields) => {
    const values = form.getValues('steps');
    const order = steps.fields.map((field) => field.id);
    steps.replace(reordered.map((item) => values[order.indexOf(item.id)]));
  };

  // A row follows its element: its name and type, and whether it is a percent that needs a line to be taken of
  const handleElementPick = (index: number, option: PriceElementOption) => {
    const isPercent = isPercentCalculation(option.additionals.calculation);
    form.setValue(`steps.${index}.priceElementName`, option.label);
    form.setValue(`steps.${index}.priceElementKind`, option.additionals.kind);
    const isValueScaled = !isPercent && option.additionals.scaleBasis === PriceScaleBasisValues.VALUE;
    form.setValue(`steps.${index}.isPercent`, isPercent);
    form.setValue(
      `steps.${index}.isIncluded`,
      option.additionals.calculation === PriceCalculationValues.PERCENT_INCLUDED,
    );
    form.setValue(`steps.${index}.isValueScaled`, isValueScaled);
    if (isPercent || isValueScaled) return;
    form.setValue(`steps.${index}.fromKey`, undefined);
    form.setValue(`steps.${index}.toKey`, undefined);
  };

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        code: data.code,
        name: data.name,
        steps: stepsPayload(data.steps),
        exclusions: exclusionsPayload(data.exclusions),
      })}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <TextField name="name" label="Name" placeholder="e.g. Retail pricing" />
        <TextField name="code" label="Code" placeholder="e.g. retail-pricing" />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Typography variant="body2" className="font-medium">
              Applied from top to bottom
            </Typography>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => steps.append(elementRow())}>
                <Plus className="mr-1 size-3" />
                Add Element
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => steps.append(subtotalRow())}>
                <Plus className="mr-1 size-3" />
                Add Subtotal
              </Button>
            </div>
          </div>
          <div className="flex items-center gap-1.5 border border-transparent px-2 text-xs font-medium text-muted-foreground">
            <div className="w-4" />
            <div className="w-24 shrink-0">Type</div>
            <div className="min-w-0 flex-1">Price Element or Subtotal</div>
            <div className="w-48 shrink-0">Taken Of</div>
            <div className="w-48 shrink-0">Through</div>
            <div className="w-8" />
          </div>
          <SortableList items={steps.fields} onReorder={handleReorder} className="space-y-2">
            {steps.fields.map((field, index) => (
              <SortableItem key={field.id} id={field.id} className="rounded-lg border p-2">
                <div className="flex items-start gap-1.5">
                  <div className="flex h-9 w-4 items-center justify-center">
                    <SortableDragHandle />
                  </div>
                  <div className="flex h-9 w-24 shrink-0 items-center">
                    <RowTypeBadge row={rows[index]} />
                  </div>
                  {field.kind === PricingSchemeStepKindValues.ELEMENT ? (
                    <>
                      <div className="min-w-0 flex-1">
                        <PriceElementSelector
                          name={`steps.${index}.priceElementId`}
                          label=""
                          onOptionSelect={(option) => handleElementPick(index, option)}
                        />
                      </div>
                      <div className="w-48 shrink-0">
                        <Select
                          name={`steps.${index}.fromKey`}
                          placeholder={rows[index]?.isValueScaled ? 'Price so far' : 'Percent of'}
                          options={rowOptions(rows, index)}
                          clearable={rows[index]?.isValueScaled === true}
                          disabled={!rows[index]?.isPercent && !rows[index]?.isValueScaled}
                          disabledTip="Only a percent or an amount scaled by value is taken of another line"
                        />
                      </div>
                      <div className="w-48 shrink-0">
                        <Select
                          name={`steps.${index}.toKey`}
                          placeholder="That line only"
                          options={rowOptions(rows, index, rangeOf(rows, index).fromIndex + 1)}
                          clearable
                          disabled={!rows[index]?.isPercent && !rows[index]?.isValueScaled}
                          disabledTip="Only a percent or an amount scaled by value is taken of another line"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <TextField name={`steps.${index}.label`} placeholder="e.g. Net price" />
                      </div>
                      <div className="w-48 shrink-0">
                        <Select
                          name={`steps.${index}.fromKey`}
                          placeholder="Everything above"
                          options={rowOptions(rows, index)}
                          clearable
                        />
                      </div>
                      <div className="w-48 shrink-0">
                        <Select
                          name={`steps.${index}.toKey`}
                          placeholder="That line only"
                          options={rowOptions(rows, index, rangeOf(rows, index).fromIndex + 1)}
                          clearable
                        />
                      </div>
                    </>
                  )}
                  <div className="flex h-9 w-8 items-center justify-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink"
                      onClick={() => steps.remove(index)}
                      disabled={steps.fields.length <= 1}
                      disabledTip="A pricing scheme needs at least one line"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                {field.kind === PricingSchemeStepKindValues.ELEMENT && (
                  <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 pl-[7.75rem]">
                    <Checkbox name={`steps.${index}.isRequired`} label="Must have a value" />
                    <Checkbox name={`steps.${index}.isStatistical`} label="For information only" />
                    <Checkbox name={`steps.${index}.isManual`} label="Entered by hand" />
                  </div>
                )}
              </SortableItem>
            ))}
          </SortableList>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Typography variant="body2" className="font-medium">
              Exclusion Rules
            </Typography>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => exclusions.append({ procedure: PriceExclusionProcedureValues.BEST_BETWEEN_ELEMENTS })}
              disabled={exclusions.fields.length >= MAX_PRICING_SCHEME_EXCLUSIONS}
              disabledTip={`A pricing scheme holds at most ${MAX_PRICING_SCHEME_EXCLUSIONS} exclusion rules`}
            >
              <Plus className="mr-1 size-3" />
              Add Exclusion Rule
            </Button>
          </div>
          {exclusions.fields.map((field, index) => (
            <div key={field.id} className="flex items-start gap-1.5 rounded-lg border p-2">
              <div className="min-w-0 flex-1">
                <Select
                  name={`exclusions.${index}.procedure`}
                  options={priceExclusionProcedureOptions}
                  clearable={false}
                />
              </div>
              <div className="w-52 shrink-0">
                <PriceExclusionGroupSelector name={`exclusions.${index}.priceExclusionGroupId`} label="" />
              </div>
              <div className="w-52 shrink-0">
                <PriceExclusionGroupSelector
                  name={`exclusions.${index}.secondPriceExclusionGroupId`}
                  label=""
                  placeholder="Second group"
                  disabled={!isTwoGroupRule(exclusionRows[index])}
                  disabledTip="Only a rule between two groups takes a second group"
                />
              </div>
              <div className="flex h-9 w-8 items-center justify-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink"
                  onClick={() => exclusions.remove(index)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        <SchemeExample rows={rows} />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Add Pricing Scheme
        </Button>
      </DialogActions>
    </Form>
  );
};

export const EditPricingSchemeDialog: React.FC<DialogProps & { scheme: PricingSchemeData }> = ({
  scheme,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdatePricingSchemeFormInput, unknown, UpdatePricingSchemeFormData>({
    resolver: zodResolver(updatePricingSchemeSchema),
    defaultValues: {
      name: scheme.name,
      steps: rowsOf(scheme),
      exclusions: scheme.exclusions.map((exclusion) => ({
        procedure: exclusion.procedure,
        priceExclusionGroupId: exclusion.priceExclusionGroupId,
        ...(exclusion.secondPriceExclusionGroupId
          ? { secondPriceExclusionGroupId: exclusion.secondPriceExclusionGroupId }
          : {}),
      })),
    },
  });
  const updateMutation = useUpdatePricingScheme({ onSuccess });
  const steps = useFieldArray({ control: form.control, name: 'steps' });
  const rows = useWatch({ control: form.control, name: 'steps' });
  const exclusions = useFieldArray({ control: form.control, name: 'exclusions' });
  const exclusionRows = useWatch({ control: form.control, name: 'exclusions' });

  // Reorders the step rows by drag, keeping each row's live values
  const handleReorder = (reordered: typeof steps.fields) => {
    const values = form.getValues('steps');
    const order = steps.fields.map((field) => field.id);
    steps.replace(reordered.map((item) => values[order.indexOf(item.id)]));
  };

  // A row follows its element: its name and type, and whether it is a percent that needs a line to be taken of
  const handleElementPick = (index: number, option: PriceElementOption) => {
    const isPercent = isPercentCalculation(option.additionals.calculation);
    form.setValue(`steps.${index}.priceElementName`, option.label);
    form.setValue(`steps.${index}.priceElementKind`, option.additionals.kind);
    const isValueScaled = !isPercent && option.additionals.scaleBasis === PriceScaleBasisValues.VALUE;
    form.setValue(`steps.${index}.isPercent`, isPercent);
    form.setValue(
      `steps.${index}.isIncluded`,
      option.additionals.calculation === PriceCalculationValues.PERCENT_INCLUDED,
    );
    form.setValue(`steps.${index}.isValueScaled`, isValueScaled);
    if (isPercent || isValueScaled) return;
    form.setValue(`steps.${index}.fromKey`, undefined);
    form.setValue(`steps.${index}.toKey`, undefined);
  };

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: scheme.id,
        data: { name: data.name, steps: stepsPayload(data.steps), exclusions: exclusionsPayload(data.exclusions) },
      })}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <TextField name="name" label="Name" placeholder="e.g. Retail pricing" />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Typography variant="body2" className="font-medium">
              Applied from top to bottom
            </Typography>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => steps.append(elementRow())}>
                <Plus className="mr-1 size-3" />
                Add Element
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => steps.append(subtotalRow())}>
                <Plus className="mr-1 size-3" />
                Add Subtotal
              </Button>
            </div>
          </div>
          <div className="flex items-center gap-1.5 border border-transparent px-2 text-xs font-medium text-muted-foreground">
            <div className="w-4" />
            <div className="w-24 shrink-0">Type</div>
            <div className="min-w-0 flex-1">Price Element or Subtotal</div>
            <div className="w-48 shrink-0">Taken Of</div>
            <div className="w-48 shrink-0">Through</div>
            <div className="w-8" />
          </div>
          <SortableList items={steps.fields} onReorder={handleReorder} className="space-y-2">
            {steps.fields.map((field, index) => (
              <SortableItem key={field.id} id={field.id} className="rounded-lg border p-2">
                <div className="flex items-start gap-1.5">
                  <div className="flex h-9 w-4 items-center justify-center">
                    <SortableDragHandle />
                  </div>
                  <div className="flex h-9 w-24 shrink-0 items-center">
                    <RowTypeBadge row={rows[index]} />
                  </div>
                  {field.kind === PricingSchemeStepKindValues.ELEMENT ? (
                    <>
                      <div className="min-w-0 flex-1">
                        <PriceElementSelector
                          name={`steps.${index}.priceElementId`}
                          label=""
                          onOptionSelect={(option) => handleElementPick(index, option)}
                        />
                      </div>
                      <div className="w-48 shrink-0">
                        <Select
                          name={`steps.${index}.fromKey`}
                          placeholder={rows[index]?.isValueScaled ? 'Price so far' : 'Percent of'}
                          options={rowOptions(rows, index)}
                          clearable={rows[index]?.isValueScaled === true}
                          disabled={!rows[index]?.isPercent && !rows[index]?.isValueScaled}
                          disabledTip="Only a percent or an amount scaled by value is taken of another line"
                        />
                      </div>
                      <div className="w-48 shrink-0">
                        <Select
                          name={`steps.${index}.toKey`}
                          placeholder="That line only"
                          options={rowOptions(rows, index, rangeOf(rows, index).fromIndex + 1)}
                          clearable
                          disabled={!rows[index]?.isPercent && !rows[index]?.isValueScaled}
                          disabledTip="Only a percent or an amount scaled by value is taken of another line"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <TextField name={`steps.${index}.label`} placeholder="e.g. Net price" />
                      </div>
                      <div className="w-48 shrink-0">
                        <Select
                          name={`steps.${index}.fromKey`}
                          placeholder="Everything above"
                          options={rowOptions(rows, index)}
                          clearable
                        />
                      </div>
                      <div className="w-48 shrink-0">
                        <Select
                          name={`steps.${index}.toKey`}
                          placeholder="That line only"
                          options={rowOptions(rows, index, rangeOf(rows, index).fromIndex + 1)}
                          clearable
                        />
                      </div>
                    </>
                  )}
                  <div className="flex h-9 w-8 items-center justify-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink"
                      onClick={() => steps.remove(index)}
                      disabled={steps.fields.length <= 1}
                      disabledTip="A pricing scheme needs at least one line"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                {field.kind === PricingSchemeStepKindValues.ELEMENT && (
                  <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 pl-[7.75rem]">
                    <Checkbox name={`steps.${index}.isRequired`} label="Must have a value" />
                    <Checkbox name={`steps.${index}.isStatistical`} label="For information only" />
                    <Checkbox name={`steps.${index}.isManual`} label="Entered by hand" />
                  </div>
                )}
              </SortableItem>
            ))}
          </SortableList>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Typography variant="body2" className="font-medium">
              Exclusion Rules
            </Typography>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => exclusions.append({ procedure: PriceExclusionProcedureValues.BEST_BETWEEN_ELEMENTS })}
              disabled={exclusions.fields.length >= MAX_PRICING_SCHEME_EXCLUSIONS}
              disabledTip={`A pricing scheme holds at most ${MAX_PRICING_SCHEME_EXCLUSIONS} exclusion rules`}
            >
              <Plus className="mr-1 size-3" />
              Add Exclusion Rule
            </Button>
          </div>
          {exclusions.fields.map((field, index) => (
            <div key={field.id} className="flex items-start gap-1.5 rounded-lg border p-2">
              <div className="min-w-0 flex-1">
                <Select
                  name={`exclusions.${index}.procedure`}
                  options={priceExclusionProcedureOptions}
                  clearable={false}
                />
              </div>
              <div className="w-52 shrink-0">
                <PriceExclusionGroupSelector name={`exclusions.${index}.priceExclusionGroupId`} label="" />
              </div>
              <div className="w-52 shrink-0">
                <PriceExclusionGroupSelector
                  name={`exclusions.${index}.secondPriceExclusionGroupId`}
                  label=""
                  placeholder="Second group"
                  disabled={!isTwoGroupRule(exclusionRows[index])}
                  disabledTip="Only a rule between two groups takes a second group"
                />
              </div>
              <div className="flex h-9 w-8 items-center justify-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink"
                  onClick={() => exclusions.remove(index)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        <SchemeExample rows={rows} />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save
        </Button>
      </DialogActions>
    </Form>
  );
};
