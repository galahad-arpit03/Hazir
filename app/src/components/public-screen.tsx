import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useStore } from '@/data/store';
import { useT } from '@/i18n';
import { colors, space } from '@/theme';
import { Wordmark } from './brand';
import { Banner, Card, PageHeader, Screen, Segmented, Text } from './ui';

export function LanguagePicker() {
  const { language, setLanguage } = useStore();
  return (
    <Segmented
      value={language}
      onChange={setLanguage}
      options={[
        { value: 'en', label: 'English' },
        { value: 'hi', label: 'हिन्दी' },
      ]}
    />
  );
}

/** Frame for the screens people see before signing in. */
export function PublicScreen({ title, subtitle, back, children, below }: { title: string; subtitle?: string; back?: boolean; children: ReactNode; below?: ReactNode }) {
  const t = useT();
  return (
    <Screen
      maxWidth={460}
      night={
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, flexWrap: 'wrap' }}>
          <View style={{ gap: 4 }}>
            <Wordmark size={26} />
            <Text variant="small" color={colors.haze}>
              {t('login.tagline')}
            </Text>
          </View>
          <View style={{ width: 170 }}>
            <LanguagePicker />
          </View>
        </View>
      }>
      <Card style={{ gap: space.lg }}>
        <PageHeader title={title} subtitle={subtitle} back={back ? '/login' : undefined} />
        {children}
      </Card>
      {below}
      <Banner tone="neutral" icon="flask-outline" title={t('common.sample')} />
    </Screen>
  );
}
