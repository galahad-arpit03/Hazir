import { Redirect, usePathname } from 'expo-router';
import type { ComponentType } from 'react';

import { useMe, useStore } from '@/data/store';
import type { Role } from '@/data/types';
import { useT } from '@/i18n';
import { SECTIONS } from '@/lib/sections';
import { NoHostels } from './admin/office';
import { MissingPage } from './missing-page';
import { List, ListItem, Screen } from './ui';

/**
 * Picks the screen for the current role. Roles share addresses such as /leave but see different screens. An admin
 * gets the warden's screen where there is no admin one, for one hostel at a time.
 */
export function forRoles(screens: Partial<Record<Role, ComponentType>>) {
  return function RoleScreen() {
    const me = useMe();
    if (!me) return null;
    const own = screens[me.role];
    const Chosen = own ?? (me.role === 'admin' ? screens.warden : undefined);
    if (!Chosen) return <Redirect href="/home" />;
    if (!own && me.hostelId === 'all') return <PickHostel />;
    return <Chosen />;
  };
}

/** Shown when an admin opens a one-hostel page from the combined view. Choosing continues to the page. */
function PickHostel() {
  const me = useMe();
  const { switchContext } = useStore();
  const t = useT();
  if (!me?.hostels.length) return <NoHostels title={t('nav.hostels')} />;
  return (
    <Screen title={t('pick.title')} subtitle={t('pick.subtitle')} back="/home" maxWidth={720}>
      <List>
        {me.hostels.map((h, i) => <ListItem key={h.id} icon="business-outline" iconTone="brand" title={h.name} onPress={() => switchContext({ role: 'admin', hostelId: h.id })} last={i === me.hostels.length - 1} />)}
      </List>
    </Screen>
  );
}

/** An address that exists for another role goes home; anything else is missing. */
export function UnknownPage() {
  const path = `/${usePathname().split('/')[1]}`;
  const known = Object.values(SECTIONS).some((list) => list.some((s) => s.path === path));
  return known ? <Redirect href="/home" /> : <MissingPage />;
}
