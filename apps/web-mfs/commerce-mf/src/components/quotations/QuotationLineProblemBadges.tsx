import { Badge } from '@vritti/quantum-ui/Badge';
import { StringCell } from '@vritti/quantum-ui/DataTable';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Tooltip } from '@vritti/quantum-ui/Tooltip';
import {
  QUOTATION_LINE_PROBLEM_LABELS,
  QUOTATION_LINE_PROBLEMS_BLOCKING_EVERY_POSTING,
  type QuotationLineProblem,
} from '@/schemas/quotations';

// A problem's label, its message and sites on hover; one stopping every posting stands out from a same-day price
export const QuotationLineProblemBadge = ({ problem }: { problem: QuotationLineProblem }) => (
  <Tooltip
    content={
      problem.sites.length > 0
        ? `${problem.message} ${problem.sites.map((site) => site.siteName).join(', ')}.`
        : problem.message
    }
  >
    <Badge variant={QUOTATION_LINE_PROBLEMS_BLOCKING_EVERY_POSTING.includes(problem.code) ? 'warning' : 'secondary'}>
      {QUOTATION_LINE_PROBLEM_LABELS[problem.code]}
    </Badge>
  </Tooltip>
);

// A line's problems, or nothing when it has none
export const QuotationLineProblems = ({ problems }: { problems: QuotationLineProblem[] }) =>
  problems.length > 0 ? (
    <div className="flex flex-wrap gap-1">
      {problems.map((problem) => (
        <QuotationLineProblemBadge key={problem.code} problem={problem} />
      ))}
    </div>
  ) : (
    <StringCell value={null} />
  );

// How many lines have a problem, or nothing when none do
export const QuotationProblemLineCount = ({ count }: { count: number }) =>
  count > 0 ? <Badge variant="warning">{`${pluralize('line', count, true)} with problems`}</Badge> : null;
