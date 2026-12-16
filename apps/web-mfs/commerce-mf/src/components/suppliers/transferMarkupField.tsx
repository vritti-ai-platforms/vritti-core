import { TextField } from '@vritti/quantum-ui/TextField';

// The markup an internal supplier sells at to another of our legal entities; returned as an element so it sits directly
// in the form, and nothing for a supplier from outside
export function transferMarkupField(internal: boolean) {
  return internal ? (
    <TextField
      name="transferMarkupPercent"
      label="Transfer Markup (%)"
      type="number"
      placeholder="e.g. 5"
      description="Added to the cost of stock it sends to this legal entity, when the site belongs to another legal entity"
    />
  ) : null;
}
