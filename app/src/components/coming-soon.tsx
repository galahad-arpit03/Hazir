import { Redirect, router, usePathname } from 'expo-router';
import type { ComponentType } from 'react';

import { useMe } from '@/data/store';
import type { Role } from '@/data/types';
import { useT } from '@/i18n';
import { SECTIONS } from '@/lib/sections';
import { MissingPage } from './missing-page';
import { Button, Card, EmptyState, Screen } from './ui';

/** Stands in for a section this role will get in a later phase. */
export function ComingSoon() {
  const pathname = usePathname();
  const me = useMe();
  const t = useT();
  if (!me) return null;
  const path = `/${pathname.split('/')[1]}`;
  const info = SECTIONS[me.role].find((s) => s.path === path);
  if (!info?.phase) {
    const known = Object.values(SECTIONS).some((list) => list.some((s) => s.path === path));
    return known ? <Redirect href="/home" /> : <MissingPage />;
  }
  return (
    <Screen title={t(info.label)} back={!info.tab} maxWidth={720}>
      <Card>
        <EmptyState
          icon={info.icon}
          title={t('soon.title', { phase: info.phase })}
          message={t('soon.message')}
          action={<Button label={t('common.home')} variant="soft" onPress={() => router.navigate('/home')} />}
        />
      </Card>
    </Screen>
  );
}

/** Picks the screen for the current role. Roles share addresses such as /leave but see different screens. */
export function forRoles(screens: Partial<Record<Role, ComponentType>>) {
  return function RoleScreen() {
    const me = useMe();
    if (!me) return null;
    const Screen = screens[me.role];
    if (Screen) return <Screen />;
    return <Fallback />;
  };
}

/** A page this role has no plan for, such as /setup for a warden, goes home. */
function Fallback() {
  const pathname = usePathname();
  const me = useMe();
  const planned = me && SECTIONS[me.role].some((s) => s.phase && s.path === `/${pathname.split('/')[1]}`);
  return planned ? <ComingSoon /> : <Redirect href="/home" />;
}
