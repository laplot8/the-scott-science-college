export const principalLinks = {
  '/registry': 'Students',
  '/attendance': 'Attendance',
  '/timetable': 'Timetable',
  '/communications': 'Notices',
  '/reports': 'Academic reports',
  '/learning': 'Learning',
  '/assessments': 'Assessments',
} as const;

// Only these exact label and destination pairs can enter the Principal page data.
export const principalMetrics = {
  present: ['Student attendance · Present', '/attendance', 'Present marks', 'Recorded periods'],
  absent: ['Student attendance · Absent', '/attendance', 'Absent marks', 'Recorded periods'],
  leave: ['Student attendance · Leave', '/attendance', 'On leave', 'Recorded periods'],
  notRecorded: [
    'Student attendance · NotRecorded',
    '/attendance',
    'Not recorded',
    'Recorded periods',
  ],
  teaching: [
    'Effective teaching allocations',
    '/timetable',
    'Teaching allocations',
    'Overlap with selected dates',
  ],
  learning: ['Visible learning items', '/learning', 'Learning items', 'In the selected period'],
  assessments: [
    'Unpublished assessments',
    '/assessments',
    'Unpublished assessments',
    'Drafts and reviews in the period',
  ],
  notices: ['Visible notices', '/communications', 'Notices', 'Current notices'],
  support: ['Visible support cases', '/communications', 'Support cases', 'Current cases'],
  unread: [
    'Unread internal notifications',
    '/communications',
    'Unread notifications',
    'Current inbox',
  ],
  ownPresent: [
    'Own attendance · Present',
    '/attendance',
    'Days marked present',
    'Your recorded days',
  ],
  ownAbsent: ['Own attendance · Absent', '/attendance', 'Days marked absent', 'Your recorded days'],
  ownLeave: ['Own attendance · Leave', '/attendance', 'Days on leave', 'Your recorded days'],
  ownNotRecorded: [
    'Own attendance · NotRecorded',
    '/attendance',
    'Days not recorded',
    'Your recorded days',
  ],
  ownPendingLeave: [
    'Own pending leave',
    '/attendance',
    'Your pending leave',
    'Requests overlapping selected dates',
  ],
} as const satisfies Record<string, readonly [string, keyof typeof principalLinks, string, string]>;

export const principalQueues = {
  approvals: [
    'Assessment awaiting independent review',
    '/assessments',
    'Assessment approvals',
    'Assessment awaiting review',
  ],
  drafts: [
    'Assessment draft, not published',
    '/assessments',
    'Assessment drafts',
    'Unpublished assessment draft',
  ],
  timetable: [
    'Allocation has no published lesson in this range',
    '/timetable',
    'Timetable gaps',
    'Allocation without a published lesson',
  ],
} as const;

export type PrincipalMetric = keyof typeof principalMetrics;
export type PrincipalLink = keyof typeof principalLinks;
export type PrincipalQueue = keyof typeof principalQueues;
export type PrincipalOverview = {
  from: string;
  to: string;
  page: number;
  total: number;
  hasNext: boolean;
  metrics: Partial<Record<PrincipalMetric, number>>;
  activeStudents?: number;
  journeys: PrincipalLink[];
  reviews: string[];
};
export type PrincipalFilters = {
  from?: string;
  to?: string;
  sectionId?: string;
  page?: string;
  queue: PrincipalQueue;
};
