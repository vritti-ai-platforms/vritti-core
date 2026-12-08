import { PO_QUOTATIONS } from '@vritti/commerce-permissions/quotations';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useConfirm, useFormatters } from '@vritti/quantum-ui/hooks';
import { Send, Undo2 } from 'lucide-react';
import { usePostQuotation, useRemoveQuotationPosting } from '@/hooks/purchasing-org/quotations';
import type { QuotationDetail } from '@/schemas/quotations';

// Whether the quotation is posted as the purchasing organization's prices: posting writes them from its start date,
// removing the posting takes them back
export const QuotationPostingTab = ({ quotation }: { quotation: QuotationDetail }) => {
  const confirm = useConfirm();
  const fmt = useFormatters();
  const postMutation = usePostQuotation(quotation.id);
  const removeMutation = useRemoveQuotationPosting(quotation.id);

  const handlePost = async () => {
    const confirmed = await confirm({
      title: `Post quotation "${quotation.quotationNumber}"?`,
      description: `Its prices will apply at all your sites from ${fmt.date(quotation.validFrom).primary}.`,
      confirmLabel: 'Post',
    });
    if (confirmed) postMutation.mutate();
  };

  const handleRemove = async () => {
    const confirmed = await confirm({
      title: 'Remove the posting?',
      description: 'Its prices are removed, even ones already in use, and the previous prices apply again.',
      confirmLabel: 'Remove',
      variant: 'destructive',
    });
    if (confirmed) removeMutation.mutate();
  };

  if (!quotation.postedAt) {
    return (
      <Empty
        icon={<Send />}
        title="Not posted yet"
        description="Post this quotation to start using its prices at all your sites."
        action={
          <Button
            size="sm"
            permission={PO_QUOTATIONS.post}
            startAdornment={<Send className="size-4" />}
            onClick={handlePost}
            isLoading={postMutation.isPending}
            disabled={quotation.items.length === 0}
            disabledTip="Add at least one line first"
          >
            Post Quotation
          </Button>
        }
      />
    );
  }

  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-6">
        <div className="grid grid-cols-2 gap-6">
          <DetailField label="Posted" type="dateTime" value={quotation.postedAt} />
          <DetailField label="Applies To" type="string" value="All sites" />
        </div>
        <Button
          size="sm"
          variant="destructive"
          permission={PO_QUOTATIONS.post}
          startAdornment={<Undo2 className="size-4" />}
          isLoading={removeMutation.isPending}
          onClick={handleRemove}
        >
          Remove Posting
        </Button>
      </CardContent>
    </Card>
  );
};
