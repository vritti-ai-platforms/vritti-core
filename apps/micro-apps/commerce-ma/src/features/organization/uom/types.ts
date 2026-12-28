export type UomRoute = 'UomMeasuresList' | 'UomMeasureDetail';

export interface UomMeasureDetailParams {
  // The measure whose units are shown; the packing units without one
  measureKey?: string;
}

// PushNavigator.push is param-less, so screens navigate via React Navigation's navigate directly.
export type UomNavigation = {
  navigate: (screen: 'UomMeasureDetail', params: UomMeasureDetailParams) => void;
  goBack: () => void;
};
