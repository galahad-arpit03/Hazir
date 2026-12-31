import type { IconName } from '@/components/ui';
import type { Role } from '@/data/types';
import type { TKey } from '@/i18n';

export interface SectionInfo {
  path: string;
  label: TKey;
  icon: IconName;
  iconActive: IconName;
  /** Build phase that delivers the real screen. Absent once it is built. */
  phase?: 4;
  /** Shown in the phone's bottom bar. */
  tab?: boolean;
}

const s = (path: string, label: TKey, icon: string, phase?: SectionInfo['phase'], tab = false): SectionInfo => ({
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
    s('/status', 'nav.status', 'location', undefined, true),
    s('/leave', 'nav.leave', 'airplane', undefined, true),
    s('/mess', 'nav.mess', 'restaurant', undefined, true),
    s('/complaints', 'nav.complaints', 'construct'),
    s('/notices', 'nav.notices', 'megaphone'),
    s('/votes', 'nav.votes', 'checkbox'),
    s('/meetings', 'nav.meetings', 'calendar'),
    s('/room', 'nav.room', 'bed'),
    s('/private-report', 'nav.privateReport', 'shield'),
  ],
  warden: [
    s('/presence', 'nav.presence', 'people', undefined, true),
    s('/curfew', 'nav.curfew', 'moon', undefined, true),
    s('/leave', 'nav.leave', 'airplane', undefined, true),
    s('/students', 'nav.students', 'school'),
    s('/beds', 'nav.beds', 'bed'),
    s('/complaints', 'nav.complaints', 'construct'),
    s('/mess', 'nav.mess', 'restaurant'),
    s('/notices', 'nav.notices', 'megaphone'),
    s('/votes', 'nav.votes', 'checkbox'),
    s('/meetings', 'nav.meetings', 'calendar'),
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
