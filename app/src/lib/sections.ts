import type { IconName } from '@/components/ui';
import type { Role } from '@/data/types';
import type { TKey } from '@/i18n';

export interface SectionInfo {
  path: string;
  label: TKey;
  icon: IconName;
  iconActive: IconName;
  /** Build phase that delivers the real screen. */
  phase: 2 | 3 | 4;
  /** Shown in the phone's bottom bar. */
  tab?: boolean;
}

const s = (path: string, label: TKey, icon: string, phase: SectionInfo['phase'], tab = false): SectionInfo => ({
  path,
  label,
  icon: `${icon}-outline` as IconName,
  iconActive: icon as IconName,
  phase,
  tab,
});

/** What each role can open. A section missing from a role's list cannot be opened by that role. */
export const SECTIONS: Record<Role, SectionInfo[]> = {
  student: [
    s('/status', 'nav.status', 'location', 2, true),
    s('/leave', 'nav.leave', 'airplane', 2, true),
    s('/mess', 'nav.mess', 'restaurant', 2, true),
    s('/complaints', 'nav.complaints', 'construct', 2),
    s('/notices', 'nav.notices', 'megaphone', 2),
    s('/votes', 'nav.votes', 'checkbox', 2),
    s('/meetings', 'nav.meetings', 'calendar', 2),
    s('/room', 'nav.room', 'bed', 2),
  ],
  warden: [
    s('/presence', 'nav.presence', 'people', 3, true),
    s('/curfew', 'nav.curfew', 'moon', 3, true),
    s('/leave', 'nav.leave', 'airplane', 3, true),
    s('/students', 'nav.students', 'school', 3),
    s('/beds', 'nav.beds', 'bed', 3),
    s('/complaints', 'nav.complaints', 'construct', 3),
    s('/mess', 'nav.mess', 'restaurant', 3),
    s('/notices', 'nav.notices', 'megaphone', 3),
    s('/votes', 'nav.votes', 'checkbox', 3),
    s('/meetings', 'nav.meetings', 'calendar', 3),
  ],
  admin: [
    s('/hostels', 'nav.hostels', 'business', 4, true),
    s('/presence', 'nav.presence', 'people', 4, true),
    s('/private-reports', 'nav.privateReports', 'shield', 4, true),
    s('/boundaries', 'nav.boundaries', 'map', 4),
    s('/wardens', 'nav.wardens', 'person-add', 4),
    s('/import', 'nav.import', 'cloud-upload', 4),
    s('/reports', 'nav.reports', 'bar-chart', 4),
    s('/audit', 'nav.audit', 'document-text', 4),
  ],
  platform: [s('/institutions', 'nav.institutions', 'business', 4, true)],
};
