import { Button } from '@vritti/quantum-ui-native/Button';
import { usePushNavigator } from '@vritti/quantum-ui-native/hooks';
import { ListGroup, ListItem } from '@vritti/quantum-ui-native/ListItem';
import { Spinner } from '@vritti/quantum-ui-native/Spinner';
import { Text } from '@vritti/quantum-ui-native/Text';
import { setMobileBaseURL } from '@vritti/quantum-ui-native/utils';
import { View } from 'react-native';
import { VapLogo } from '../../components/VapLogo';
import { useDeployments } from '../../hooks/auth';
import { useAuthFlow } from '../../providers/AuthFlowProvider';
import type { AuthRoute } from '../../routes/auth/authRoutes';
import { buildPublicApiBaseURL } from '../../services/auth';
import type { Deployment } from '../../types/deployment';
import { AuthLayout } from './components/AuthLayout';

export const DeploymentSelectionScreen = () => {
  const { setDeployment } = useAuthFlow();
  const { push } = usePushNavigator<AuthRoute>();
  const { data: deployments, isLoading, error, refetch } = useDeployments();

  const handleSelect = async (deployment: Deployment) => {
    // Before an organization is chosen, only the deployment's api. address answers
    await setMobileBaseURL(buildPublicApiBaseURL(deployment.url));
    setDeployment(deployment.url);
    push('EmailLookup');
  };

  return (
    <AuthLayout brand={<VapLogo height={64} />} title="Welcome" description="Choose the region your organization is in">
      {isLoading ? (
        <View className="items-center">
          <Spinner size="large" />
        </View>
      ) : error ? (
        <View className="items-center gap-4">
          <Text className="text-center text-sm text-muted-foreground">
            We could not load the regions. Check your connection and try again.
          </Text>
          <Button variant="outline" onPress={refetch}>
            <Text>Try again</Text>
          </Button>
        </View>
      ) : deployments.length === 0 ? (
        <Text className="text-center text-sm text-muted-foreground">There are no regions to connect to yet.</Text>
      ) : (
        <ListGroup>
          {deployments.map((deployment) => (
            <ListItem
              key={deployment.id}
              icon={{ sfSymbol: 'globe', materialSymbol: 'public' }}
              title={deployment.name}
              description={deployment.regionName}
              onPress={() => handleSelect(deployment)}
            />
          ))}
        </ListGroup>
      )}
    </AuthLayout>
  );
};
