import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdatePurchaseSettings } from '@/hooks/purchasing-org/purchases';
import { LocationRoleValues } from '@/schemas/locations';
import {
  type PurchaseSettingsRow,
  type QuarantineLocationFormData,
  quarantineLocationSchema,
} from '@/schemas/purchases';
import { LocationSelector } from '@/selectors/location';

interface QuarantineLocationFormProps {
  settings: PurchaseSettingsRow;
  onSuccess: () => void;
  onCancel: () => void;
}

// Where a site's receipts wait while a supplier's quality check holds them; empty leaves them where they are received
export const QuarantineLocationForm: React.FC<QuarantineLocationFormProps> = ({ settings, onSuccess, onCancel }) => {
  const form = useForm<QuarantineLocationFormData>({
    resolver: zodResolver(quarantineLocationSchema),
    defaultValues: { quarantineLocationId: settings.quarantineLocationId ?? undefined },
  });
  const updateMutation = useUpdatePurchaseSettings({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        siteId: settings.siteId,
        quarantineLocationId: data.quarantineLocationId ?? null,
      })}
    >
      <FormSection title="Quarantine" contentClassName="block">
        <LocationSelector
          name="quarantineLocationId"
          label="Quarantine Location"
          placeholder="Select a storage location"
          siteId={settings.siteId}
          roles={[LocationRoleValues.STORAGE, LocationRoleValues.RESERVED_STORAGE]}
          clearable
        />
      </FormSection>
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
