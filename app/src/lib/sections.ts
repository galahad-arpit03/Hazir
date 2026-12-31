import type { IconName } from '@/components/ui';
import type { Role } from '@/data/types';
import type { TKey } from '@/i18n';

export interface SectionInfo {
  path: string;
  label: TKey;
  icon: IconName;
  iconActive: IconName;
  /** For the bottom bar, when the label is too long for it. */
  short?: TKey;
  /** Shown in the phone's bottom bar. */
  tab?: boolean;
  /** Listed under "Set up" on the admin's home. */
  setup?: boolean;
}

const s = (path: string, label: TKey, icon: string, more: Pick<SectionInfo, 'tab' | 'setup' | 'short'> = {}): SectionInfo => ({ path, label, icon: `${icon}-outline` as IconName, iconActive: icon as IconName, ...more });
const tab = { tab: true };
const setup = { setup: true };

/** What each role can open. A section missing from a role's list cannot be opened by that role. */
export const SECTIONS: Record<Role, SectionInfo[]> = {
  student: [
    s('/status', 'nav.status', 'location', tab),
    s('/leave', 'nav.leave', 'airplane', tab),
    s('/mess', 'nav.mess', 'restaurant', tab),
    s('/complaints', 'nav.complaints', 'construct'),
    s('/notices', 'nav.notices', 'megaphone'),
    s('/votes', 'nav.votes', 'checkbox'),
    s('/meetings', 'nav.meetings', 'calendar'),
    s('/room', 'nav.room', 'bed'),
    s('/private-report', 'nav.privateReport', 'shield'),
  ],
  warden: [
    s('/presence', 'nav.presence', 'people', tab),
    s('/curfew', 'nav.curfew', 'moon', tab),
    s('/leave', 'nav.leave', 'airplane', tab),
    s('/students', 'nav.students', 'school'),
    s('/beds', 'nav.beds', 'bed'),
    s('/complaints', 'nav.complaints', 'construct'),
    s('/mess', 'nav.mess', 'restaurant'),
    s('/notices', 'nav.notices', 'megaphone'),
    s('/votes', 'nav.votes', 'checkbox'),
    s('/meetings', 'nav.meetings', 'calendar'),
  ],
  admin: [
    s('/presence', 'nav.presence', 'people', tab),
    s('/hostels', 'nav.hostels', 'business', tab),
    s('/private-reports', 'nav.privateReports', 'shield', { tab: true, short: 'nav.privateShort' }),
    s('/leave', 'nav.leave', 'airplane'),
    s('/complaints', 'nav.complaints', 'construct'),
    s('/students', 'nav.students', 'school'),
    s('/beds', 'nav.beds', 'bed'),
    s('/curfew', 'nav.curfew', 'moon'),
    s('/mess', 'nav.mess', 'restaurant'),
    s('/notices', 'nav.notices', 'megaphone'),
    s('/votes', 'nav.votes', 'checkbox'),
    s('/meetings', 'nav.meetings', 'calendar'),
    s('/reports', 'nav.reports', 'bar-chart'),
    s('/wardens', 'nav.wardens', 'person-add', setup),
    s('/import', 'nav.import', 'cloud-upload', setup),
    s('/rooms', 'nav.rooms', 'grid', setup),
    s('/boundaries', 'nav.boundaries', 'map', setup),
    s('/settings', 'nav.settings', 'settings', setup),
    s('/audit', 'nav.audit', 'document-text', setup),
  ],
  platform: [s('/institutions', 'nav.institutions', 'business', tab)],
};
