import { Platform, Share } from 'react-native';

import { forRoles } from '@/components/coming-soon';
import { PRESENCE_LOOK } from '@/components/student';
import { useDesk } from '@/components/warden/desk';
import { StatusCounts } from '@/components/warden/presence-parts';
import { Badge, Banner, Button, List, ListItem, Screen, useFeedback } from '@/components/ui';
import { headcountCsv, presenceBoard, presenceCounts } from '@/data/warden';
import { useT } from '@/i18n';
import { dayOf } from '@/lib/dates';
import { useFormat } from '@/lib/format';

function Headcount() {
  const { db, now, hostel } = useDesk();
  const { toast } = useFeedback();
  const t = useT();
  const f = useFormat();
  const rows = presenceBoard(db, hostel.id, now);

  const save = async () => {
    const csv = headcountCsv(
      rows.map(({ user, status }) => ({ room: user.room ?? '', name: user.name, status: t(`presence.${status}`), phone: user.phone })),
      [t('invite.room'), t('add.name'), `${hostel.name}, ${f.when(now.toISOString())}`, t('student.phone')],
    );
    try {
      if (Platform.OS === 'web') {
        // The byte-order mark makes Excel read Hindi correctly.
        const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `headcount-${dayOf(now)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({ message: csv });
      }
    } catch {
      toast(t('head.error'), 'danger');
    }
  };

  return (
    <Screen title={t('nav.headcount')} subtitle={t('head.made', { when: f.when(now.toISOString()) })} back maxWidth={860} footer={<Button label={t('head.save')} icon="download-outline" full style={{ flex: 1 }} onPress={save} />}>
      <Banner tone="warning" icon="warning-outline" title={t('head.warning')} />
      <StatusCounts counts={presenceCounts(db, hostel.id, now)} />
      <List>
        {rows.map(({ user, status }, i) => (
          <ListItem key={user.id} title={`${user.room} · ${user.name}`} subtitle={user.phone} right={<Badge label={t(`presence.${status}`)} tone={PRESENCE_LOOK[status].tone} />} last={i === rows.length - 1} />
        ))}
      </List>
    </Screen>
  );
}

export default forRoles({ warden: Headcount });
