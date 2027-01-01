export type DeploymentType = 'shared' | 'dedicated';

export interface Deployment {
  id: string;
  name: string;
  url: string;
  type: DeploymentType;
  version: string | null;
  regionId: string;
  cloudProviderId: string;
  regionName?: string;
  regionCode?: string;
  cloudProviderName?: string;
  cloudProviderCode?: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface CloudDeploymentDto {
  id: string;
  name: string;
  url: string;
  type: DeploymentType;
  version: string | null;
  regionId: string;
  cloudProviderId: string;
  regionName?: string;
  regionCode?: string;
  cloudProviderName?: string;
  cloudProviderCode?: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface CloudDeploymentsResponse {
  result: CloudDeploymentDto[];
  count: number;
}
