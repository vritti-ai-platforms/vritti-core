import { Button } from '@vritti/quantum-ui-native/Button';
import { Form } from '@vritti/quantum-ui-native/Form';
import { PasswordField } from '@vritti/quantum-ui-native/PasswordField';
import { Text } from '@vritti/quantum-ui-native/Text';
import type { UseFormReturn } from 'react-hook-form';
import type { LoginFormValues } from '../../../schemas/auth/login';

interface LoginFormProps {
  form: UseFormReturn<LoginFormValues>;
  isSubmitting: boolean;
  isPreparingTenantURL: boolean;
  onSubmit: (values: LoginFormValues) => void;
}

export const LoginForm = ({ form, isSubmitting, isPreparingTenantURL, onSubmit }: LoginFormProps) => {
  const submit = () => form.handleSubmit(onSubmit)();

  return (
    <Form form={form} rootErrorPosition="top" className="gap-6">
      <PasswordField
        name="password"
        label="Password"
        placeholder="Enter your password"
        autoCapitalize="none"
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button isLoading={isPreparingTenantURL || isSubmitting} loadingText="Signing in..." onPress={submit}>
        <Text>Sign in</Text>
      </Button>
    </Form>
  );
};
