export type TourId =
  | 'fpc-admin-home'
  | 'tsf-admin-home'
  | 'feat-organization'
  | 'inner-organization-wizard'
  | 'feat-farmers'
  | 'inner-farmer-wizard'
  | 'inner-farmer-finance'
  | 'feat-surveys'
  | 'inner-survey-sections'
  | 'feat-shareholders'
  | 'inner-shareholder-wizard'
  | 'feat-stores'
  | 'feat-buyers'
  | 'inner-buyer-profile'
  | 'feat-suppliers'
  | 'feat-procurement'
  | 'feat-sales'
  | 'feat-supplier-procurement'
  | 'feat-farmer-orders'
  | 'inner-farmer-order-demo'
  | 'flow03-supplier-procurement-demo'
  | 'feat-tsf-fpc-management'
  | 'feat-tsf-catalog'
  | 'feat-tsf-oversight';

export type TourKind = 'home' | 'module' | 'feature' | 'inner' | 'workflow';

export type TourDemoId =
  | 'flow03-supplier-procurement'
  | 'sandbox-organization'
  | 'sandbox-farmers'
  | 'sandbox-surveys'
  | 'sandbox-shareholders'
  | 'sandbox-stores'
  | 'sandbox-buyers'
  | 'sandbox-suppliers'
  | 'sandbox-procurement'
  | 'sandbox-sales'
  | 'sandbox-farmer-orders'
  | 'sandbox-tsf-management'
  | 'sandbox-tsf-catalog';

export type TourStatus = 'NotStarted' | 'Completed' | 'Skipped';

export type TourPlacement = 'top' | 'right' | 'bottom' | 'left' | 'center';

export type TourInteractionMode =
  | 'info'
  | 'navigate'
  | 'auto-open-tab'
  | 'safe-demo';

export interface TourStep {
  /** Stable unique identifier used for persistence (`lastStepId`). */
  id: string;
  /** Short category label shown above the title. */
  module: string;
  /** Optional nested breadcrumb label shown next to module. */
  groupLabel?: string;
  /** Heading for the step tooltip. */
  title: string;
  /** Clear, concise description explaining what, why, required input, and effect. */
  description: string;
  /** Optional operational tip or safety note. */
  tip?: string;
  /** CSS selector (typically `[data-tour="..."]`) to spotlight and point the arrow at. */
  targetSelector?: string;
  /** Route to navigate to before locating `targetSelector`. */
  route?: string;
  /** Optional tab button selector to activate automatically before locating `targetSelector`. */
  tabSelector?: string;
  /** Optional accordion button selector to expand automatically before locating `targetSelector`. */
  accordionSelector?: string;
  /** Preferred tooltip placement relative to the highlighted element. */
  placement?: TourPlacement;
  /** Interaction style for this step. */
  interactionMode?: TourInteractionMode;
  /** Optional nested child tour ID for "Explore this section" drill-down. */
  childTourId?: TourId;
  /** Optional label for the nested child tour button. */
  childTourLabel?: string;
  /** If true, highlights a safe mutation boundary (explains action without executing it). */
  isSafeMutationBoundary?: boolean;
  /** If true, silently skip when target does not apply to the current screen state. */
  optional?: boolean;
  /** Roles allowed to see this step. If omitted, visible to all roles in the tour. */
  roles?: Array<'FpcAdmin' | 'TsfAdmin'>;
  /** Optional permission codes; if specified, user must hold at least one. */
  anyPermissions?: string[];
  /** Optional flag indicating whether the step needs the sidebar expanded on desktop. */
  requiresExpandedSidebar?: boolean;
  /** Optional action hint text shown if target cannot be located. */
  fallbackMessage?: string;
}

export interface TourDefinition {
  id: TourId;
  kind?: TourKind;
  moduleId?: string;
  moduleLabel?: string;
  summary?: string;
  demoId?: TourDemoId;
  parentTourId?: TourId;
  version: number;
  title: string;
  role: 'FpcAdmin' | 'TsfAdmin';
  allowedRoles?: Array<'FpcAdmin' | 'TsfAdmin'>;
  anyPermissions?: string[];
  defaultRoute: string;
  steps: TourStep[];
}

export interface UserTourStateDto {
  tourId: string;
  fpcId: string | null;
  status: TourStatus;
  tourVersion: number;
  completedVersion: number | null;
  skippedVersion: number | null;
  completedAtUtc: string | null;
  skippedAtUtc: string | null;
  lastReplayedAtUtc: string | null;
  replayCount: number;
  lastStepId: string | null;
  shouldAutoStart: boolean;
}

export interface UpdateUserTourStateRequest {
  tourVersion: number;
  lastStepId?: string | null;
  fpcId?: string | null;
}

export interface GetUserTourStatusParams {
  tourId: TourId;
  version: number;
  fpcId?: string | null;
}
