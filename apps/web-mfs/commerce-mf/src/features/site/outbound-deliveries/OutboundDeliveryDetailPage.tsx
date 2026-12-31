import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Undo2 } from 'lucide-react';
import { useState } from 'react';
import { OUTBOUND_DELIVERY_KIND_LABELS } from '@/components/outbound-deliveries/outbound-delivery-labels';
import { useOutboundDelivery } from '@/hooks/site/outbound-deliveries';
import { OutboundDeliveryKindValues, OutboundDeliveryStatusValues } from '@/schemas/outbound-deliveries';
import { OutboundDeliveryStepBadge } from './components/OutboundDeliveryStepBadge';
import { outboundDeliveryStepperProps } from './components/OutboundDeliveryStepBar';
import { OutboundDeliveryTransportDocument } from './components/OutboundDeliveryTransportDocument';
import { outboundDeliveryStatusStep } from './components/outbound-delivery-flow';
import { TakeBackOutboundDeliveryDialog } from './forms/TakeBackOutboundDeliveryDialog';
import { OutboundDeliveryStepView } from './steps/OutboundDeliveryStepView';

// `…/deliveries/<number~id>` — a delivery's header, its statuses as steps and the view of the status looked at: the
// one it is on by default; one behind it opens read-only
export const OutboundDeliveryDetailPage = () => {
  const fmt = useFormatters();
  const { id } = useSlugParams('deliverySlug');
  const { data: delivery } = useOutboundDelivery(id);
  const takeBackDialog = useDialog();
  const current = outboundDeliveryStatusStep(delivery);
  // The step picked on the bar, dropped once the delivery moves on so the new step opens
  const [selection, setSelection] = useState({ step: current, viewed: current });
  const viewed = selection.step === current ? selection.viewed : current;
  const isTransfer = delivery.kind !== OutboundDeliveryKindValues.SALE;
  const sources = [...new Set(delivery.items.flatMap((item) => item.orderNumber ?? item.poNumber ?? []))];

  const takeBackTip =
    delivery.reversedAt !== null
      ? 'Already taken back'
      : delivery.status !== OutboundDeliveryStatusValues.SHIPPED
        ? 'Only an outbound delivery that has left can be taken back'
        : undefined;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={delivery.deliveryNumber}
        titleSlot={
          <div className="flex items-center gap-2">
            <Badge variant="outline">{OUTBOUND_DELIVERY_KIND_LABELS[delivery.kind]}</Badge>
            <OutboundDeliveryStepBadge delivery={delivery} />
          </div>
        }
        description={[
          delivery.shipToName,
          sources.length > 0 ? `For ${sources.join(', ')}` : null,
          `Created ${fmt.date(delivery.createdAt).primary}`,
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          isTransfer && (
            <Button
              size="sm"
              variant="destructive"
              permission={SITE_OUTBOUND_DELIVERIES.takeBack}
              disabled={takeBackTip !== undefined}
              disabledTip={takeBackTip}
              startAdornment={<Undo2 className="size-4" />}
              onClick={takeBackDialog.open}
            >
              Take Back
            </Button>
          )
        }
        stepper={outboundDeliveryStepperProps(delivery, viewed, (status) =>
          setSelection({ step: current, viewed: status }),
        )}
        defaultStepperMode="collapsed"
      />

      {isTransfer && <OutboundDeliveryTransportDocument delivery={delivery} />}

      <OutboundDeliveryStepView delivery={delivery} viewed={viewed} />

      <Dialog
        handle={takeBackDialog}
        icon={Undo2}
        iconVariant="destructive"
        title={`Take Back ${delivery.deliveryNumber}`}
        description="Its stock comes back here at the cost it left at, the receiving site’s inbound delivery is cancelled, any invoice is credited in full and what it carried is delivered again. Not possible once the receiving site has started receiving it."
        content={(close) => (
          <TakeBackOutboundDeliveryDialog deliveryId={delivery.id} onSuccess={close} onCancel={close} />
        )}
      />
    </div>
  );
};
