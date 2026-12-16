import { TabNav, type TabNavProps } from '../TabNav';

export type ProfileTabsProps<K extends string = string> = TabNavProps<K>;

/**
 * Thin presentation wrapper over the shared TabNav. It does not assume a route,
 * query string, or feature-specific tab type.
 */
export function ProfileTabs<K extends string = string>(props: ProfileTabsProps<K>) {
  return <TabNav<K> {...props} />;
}
