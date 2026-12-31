import { forRoles } from '@/components/coming-soon';
import { useStudent } from '@/components/student';
import { Badge, Banner, Button, Card, List, ListItem, Screen, Section, Stack, Text, useFeedback, type IconName } from '@/components/ui';
import { finishSetupCheck, giveConsent, locationSetup, presenceHistory, withdrawConsent } from '@/data/student';
import { SETUP_CHECKS, type SetupCheck } from '@/data/types';
import { useT } from '@/i18n';
import { dayOf } from '@/lib/dates';
import { useFormat } from '@/lib/format';
import { space } from '@/theme';

const ICONS: Record<SetupCheck, IconName> = { permission: 'location-outline', battery: 'battery-charging-outline', wifi: 'wifi-outline' };

function LocationSetupScreen() {
  const { db, run, id } = useStudent();
  const { confirm } = useFeedback();
  const t = useT();
  const f = useFormat();
  const setup = locationSetup(db, id);
  const lastReport = presenceHistory(db, id).find((e) => e.source === 'geofence');
  const waiting = !!setup.consentAt && setup.guardian === 'waiting';

  return (
    <Screen title={t('nav.setup')} subtitle={t('setup.subtitle')} back maxWidth={720}>
      {!setup.consentAt ? (
        <Card style={{ gap: space.lg }}>
          <Stack>
            <Text variant="h2">{t('setup.consentTitle')}</Text>
            <Text>{t('setup.consentWhy')}</Text>
            <Text>{t('setup.consentWhat')}</Text>
            <Text>{t('setup.consentChoice')}</Text>
          </Stack>
          {setup.guardian === 'waiting' && <Banner tone="warning" icon="people-outline" title={t('setup.guardianHint')} />}
          <Button label={t('setup.agree')} size="lg" onPress={() => run(giveConsent)} />
        </Card>
      ) : (
        <>
          <Banner tone="success" icon="checkmark-circle-outline" title={t('setup.agreed', { date: f.date(dayOf(new Date(setup.consentAt))) })} />
          {waiting && <Banner tone="warning" icon="people-outline" title={t('setup.guardianTitle')} message={t('setup.guardianHint')} />}
          {!waiting && (
            <Section title={t('setup.checks')}>
              <List>
                {SETUP_CHECKS.map((check) => {
                  const done = setup.done.includes(check);
                  return (
                    <ListItem
                      key={check}
                      icon={ICONS[check]}
                      iconTone={done ? 'success' : 'warning'}
                      title={t(`setup.${check}`)}
                      subtitle={t(`setup.${check}Hint`)}
                      right={done ? <Badge label={t('setup.ok')} tone="success" icon="checkmark" /> : <Button label={t('setup.fix')} size="sm" onPress={() => run(finishSetupCheck, check)} />}
                    />
                  );
                })}
                <ListItem icon="time-outline" title={t('setup.lastReport')} subtitle={lastReport ? f.when(lastReport.at) : t('setup.never')} last />
              </List>
            </Section>
          )}
          <Button
            label={t('setup.withdraw')}
            variant="secondary"
            onPress={async () => {
              if (await confirm({ title: t('setup.withdraw'), message: t('setup.withdrawMessage'), confirmLabel: t('setup.withdraw'), destructive: true })) run(withdrawConsent);
            }}
          />
        </>
      )}
      <Banner tone="neutral" icon="flask-outline" title={t('common.sampleOnly')} message={t('setup.sample')} />
    </Screen>
  );
}

export default forRoles({ student: LocationSetupScreen });
