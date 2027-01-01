import { Button } from '@vritti/quantum-ui-native/Button';
import { Form } from '@vritti/quantum-ui-native/Form';
import { Text } from '@vritti/quantum-ui-native/Text';
import { TextField } from '@vritti/quantum-ui-native/TextField';
import type { UseFormReturn } from 'react-hook-form';
import type { EmailLookupFormValues } from '../../../schemas/auth/emailLookup';

interface EmailLookupFormProps {
  form: UseFormReturn<EmailLookupFormValues>;
  isSubmitting: boolean;
  onSubmit: (values: EmailLookupFormValues) => void;
}

export const EmailLookupForm = ({ form, isSubmitting, onSubmit }: EmailLookupFormProps) => {
  const submit = () => form.handleSubmit(onSubmit)();

  return (
    <Form form={form} rootErrorPosition="top" className="gap-6">
      <TextField
        name="email"
        label="Email"
        placeholder="you@company.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="next"
        onSubmitEditing={submit}
      />
      <Button isLoading={isSubmitting} loadingText="Looking up..." onPress={submit}>
        <Text>Continue</Text>
      </Button>
    </Form>
  );
};
