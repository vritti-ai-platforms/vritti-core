import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select, type SelectOption } from '@vritti/quantum-ui/Select';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { usePostQuotation } from '@/hooks/purchasing-org/quotations';
import {
  buildPostQuotationSchema,
  type PostQuotationFormData,
  type QuotationDetail,
  type QuotationPostingOptions,
  type QuotationPostingProblem,
} from '@/schemas/quotations';

interface PostQuotationFormProps {
  quotation: QuotationDetail;
  postingOptions: QuotationPostingOptions;
  onSuccess: () => void;
  onCancel: () => void;
}

// Returns a posting problem as one line naming its quotation line
function problemText(problem: QuotationPostingProblem): string {
  return `${problem.inventoryItemName} (${problem.uomSymbol}): ${problem.message}`;
}

// Posts a quotation's prices to the chosen sites, or to every site when none is chosen; sites it can't take are disabled
export const PostQuotationForm: React.FC<PostQuotationFormProps> = ({
  quotation,
  postingOptions,
  onSuccess,
  onCancel,
}) => {
  const { everySite, sites } = postingOptions;
  const everySiteBlockedBy = everySite.canPost ? null : problemText(everySite.problems[0]);
  const schema = useMemo(() => buildPostQuotationSchema({ everySiteBlockedBy }), [everySiteBlockedBy]);
  const form = useForm<PostQuotationFormData>({ resolver: zodResolver(schema) });
  const postMutation = usePostQuotation(quotation.id, { onSuccess });

  const siteOptions = sites.map(
    (site): SelectOption => ({
      value: site.siteId,
      label: site.siteName,
      disabled: !site.canPost,
      description: site.canPost ? undefined : problemText(site.problems[0]),
    }),
  );

  return (
    <Form form={form} mutation={postMutation} onCancel={onCancel}>
      <Select
        name="siteIds"
        label="Sites"
        placeholder={everySite.canPost ? 'All sites' : 'Choose sites'}
        options={siteOptions}
        multiple
        clearable
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Posting...">
          Post Quotation
        </Button>
      </DialogActions>
    </Form>
  );
};
