import { FormSection } from '@vritti/quantum-ui/Form';
import { PhoneField } from '@vritti/quantum-ui/PhoneField';
import { TextField } from '@vritti/quantum-ui/TextField';

// The group's code and name, and the buyer contact printed on its purchase orders; plain sections rather than a
// component so <Form> wires each field by name
export function purchasingGroupSections() {
  return (
    <>
      <FormSection title="Details" contentClassName="block">
        <div className="grid grid-cols-2 gap-4">
          <TextField name="code" label="Code" placeholder="e.g. pharma" />
          <TextField name="name" label="Name" placeholder="e.g. Pharma desk" />
        </div>
      </FormSection>
      <FormSection
        title="Buyer Contact"
        description="Printed on the group's purchase orders as who to contact. Both are optional."
        contentClassName="block"
      >
        <div className="grid grid-cols-2 gap-4">
          <TextField name="email" label="Email" type="email" placeholder="e.g. pharma.desk@acme.com" />
          <PhoneField name="phone" label="Phone" placeholder="e.g. +91 98765 43210" />
        </div>
      </FormSection>
    </>
  );
}
