import { router, usePathname, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Context } from '@/data/logic';
import { useMe, useStore } from '@/data/store';
import { useT, type TKey } from '@/i18n';
import { SECTIONS } from '@/lib/sections';
import { colors, radius, space } from '@/theme';
import { Wordmark } from './brand';
import { Avatar, Icon, IconButton, Text, useIsWide, type IconName } from './ui';

interface NavItem {
  path: string;
  label: TKey;
  icon: IconName;
  iconActive: IconName;
  tab?: boolean;
}

const HOME: NavItem = { path: '/home', label: 'nav.home', icon: 'home-outline', iconActive: 'home', tab: true };
const MORE: NavItem = { path: '/more', label: 'nav.more', icon: 'person-outline', iconActive: 'person', tab: true };

const isActive = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`);

/** "Ganga Hostel", "All hostels" or "All institutions". */
export function useContextName() {
  const { db } = useStore();
  const t = useT();
  return (c: Context) =>
    c.hostelId === null ? t('switch.platform') : c.hostelId === 'all' ? t('switch.all') : (db.hostels.find((h) => h.id === c.hostelId)?.name ?? '');
}

/** Bottom tabs on a phone, a sidebar on a wide screen. */
export function AppShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const wide = useIsWide();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const t = useT();
  if (!me) return null;
  const items: NavItem[] = [HOME, ...SECTIONS[me.role]];

  if (wide) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.bg }}>
        <View style={[styles.sidebar, { paddingTop: insets.top + space.xl }]}>
          <View style={{ paddingHorizontal: space.sm }}>
            <Wordmark size={19} />
          </View>
          <ContextButton />
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 2 }}>
            {items.map((item) => (
              <SidebarItem key={item.path} item={item} active={isActive(pathname, item.path)} />
            ))}
          </ScrollView>
          <SidebarItem
            item={{ path: '/notifications', label: 'nav.notifications', icon: 'notifications-outline', iconActive: 'notifications' }}
            active={pathname === '/notifications'}
            badge={me.unread}
          />
          <Pressable accessibilityRole="link" accessibilityLabel={t('more.title')} onPress={() => router.navigate('/more')} style={styles.userCard}>
            <Avatar name={me.user.name} size={36} />
            <View style={{ flex: 1 }}>
              <Text variant="smallStrong" color={colors.ink} numberOfLines={1}>
                {me.user.name}
              </Text>
              <Text variant="small" color={colors.muted}>
                {t(`role.${me.role}`)}
              </Text>
            </View>
            <Icon name="chevron-forward" size={16} color={colors.subtle} />
          </Pressable>
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    );
  }

  const tabs = [...items.filter((i) => i.tab), MORE];
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flex: 1 }}>{children}</View>
      {tabs.some((i) => i.path === pathname) && (
        <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
          {tabs.map((item) => {
            const active = item.path === pathname;
            return (
              <Pressable
                key={item.path}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={t(item.label)}
                onPress={() => router.navigate(item.path as Href)}
                style={styles.tab}>
                <View style={[styles.tabIcon, active && { backgroundColor: colors.brandSoft }]}>
                  <Icon name={active ? item.iconActive : item.icon} size={22} color={active ? colors.brand : colors.muted} />
                </View>
                <Text variant="caption" color={active ? colors.brand : colors.muted} numberOfLines={1}>
                  {t(item.label)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

function SidebarItem({ item, active, badge }: { item: NavItem; active: boolean; badge?: number }) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      onPress={() => router.navigate(item.path as Href)}
      style={({ pressed }) => [styles.navItem, pressed && { backgroundColor: colors.surfaceAlt }, active && { backgroundColor: colors.brandSoft }]}>
      <Icon name={active ? item.iconActive : item.icon} size={20} color={active ? colors.brand : colors.muted} />
      <Text variant="bodyStrong" color={active ? colors.brandDark : colors.text} style={{ flex: 1 }}>
        {t(item.label)}
      </Text>
      {!!badge && (
        <View style={styles.navBadge}>
          <Text variant="caption" color={colors.inverse}>
            {badge}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** Shows the current hostel and role; opens the switcher when there is something to switch to. */
export function ContextButton() {
  const me = useMe();
  const t = useT();
  const nameOf = useContextName();
  if (!me) return null;
  const canSwitch = me.contexts.length > 1;
  const name = nameOf(me);
  return (
    <Pressable
      disabled={!canSwitch}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${t(`role.${me.role}`)}${canSwitch ? `. ${t('switch.change')}` : ''}`}
      onPress={() => router.navigate('/switch')}
      style={({ pressed }) => [styles.context, pressed && { opacity: 0.8 }]}>
      <Icon name="business" size={18} color={colors.brand} />
      <View style={{ flexShrink: 1, flexGrow: 1 }}>
        <Text variant="smallStrong" color={colors.ink} numberOfLines={1}>
          {name}
        </Text>
        <Text variant="small" color={colors.muted}>
          {t(`role.${me.role}`)}
        </Text>
      </View>
      {canSwitch && <Icon name="swap-horizontal" size={18} color={colors.brand} />}
    </Pressable>
  );
}

/** For page headers on phones; the sidebar has its own link. */
export function NotificationBell() {
  const me = useMe();
  const wide = useIsWide();
  const t = useT();
  if (!me || wide) return null;
  return <IconButton icon="notifications-outline" label={t('nav.notifications')} badge={me.unread} onPress={() => router.push('/notifications')} />;
}

const styles = StyleSheet.create({
  tabBar: { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  tabIcon: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  sidebar: {
    width: 264,
    backgroundColor: colors.surface,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    paddingHorizontal: space.md,
    paddingBottom: space.lg,
    gap: space.lg,
  },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: 10, borderRadius: radius.md },
  navBadge: { minWidth: 22, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  userCard: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  context: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
