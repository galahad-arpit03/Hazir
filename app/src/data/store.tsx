import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { acceptInvitation, canMute, canUse, contextsFor, findAccount, institutionFor, isValidPhone, normalizePhone, phoneChangeApprovers, visibleNotifications, type Context, type InvitationProblem } from './logic';
import { checkSignUp, signUp, type SignUp, type SignUpProblem } from './platform';
import type { Ctx } from './student';
import { DEMO_CODE, createSeed } from './seed';
import type { AppNotification, DB, ID, Language, NotificationKind, Session, User } from './types';

/*
 * Phase 1 to 5: sample data kept on this device. In Phase 6 the functions below become calls to
 * the backend; screens use only this file, so they should not need to change.
 */
const STORAGE_KEY = 'hazir.v4';

interface Saved {
  db: DB;
  session: Session | null;
  language: Language;
  day: string;
}

interface Store {
  db: DB;
  session: Session | null;
  language: Language;
  setLanguage: (language: Language) => void;
  /** Same answer for a wrong code and an unknown account, so nobody can test who has an account. */
  signIn: (contact: string, code: string) => boolean;
  openSample: (userId: ID) => void;
  signOut: () => void;
  switchContext: (context: Context) => void;
  join: (code: string, phone: string) => InvitationProblem | null;
  requestPhoneChange: (email: string, code: string, newPhone: string) => 'badCode' | 'badPhone' | 'taken' | null;
  /** Checks the details, or with a code verifies the email and sends the request. */
  register: (input: SignUp, code?: string) => SignUpProblem | 'badCode' | null;
  /** Runs an action from the rule files as the signed-in person and returns its problem, if any. */
  run: <A extends unknown[], R>(action: (db: DB, ctx: Ctx, ...args: A) => R, ...args: A) => R;
  markRead: (id: ID) => void;
  markAllRead: () => void;
  toggleMute: (kind: NotificationKind) => void;
  reset: () => void;
}

const StoreContext = createContext<Store | null>(null);

let counter = 0;
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${counter++}`;
const dayOf = (d: Date) => d.toDateString();

const savable = (photos: string[]) => photos.filter((uri) => uri.startsWith('file:'));
const withoutBrowserPhotos = (user: User): User => {
  const { checkIn, checkOut } = user.student!;
  return {
    ...user,
    student: {
      ...user.student!,
      checkIn: checkIn && { ...checkIn, photos: savable(checkIn.photos) },
      checkOut: checkOut && { ...checkOut, photos: savable(checkOut.photos) },
    },
  };
};

/** Roles and hostels can change while someone is signed in, so a view they no longer hold becomes their first one. */
function validSession(db: DB, session: Session | null): Session | null {
  const user = session && db.users.find((u) => u.id === session.userId);
  if (!user || canUse(user, session)) return user ? session : null;
  const first = contextsFor(user)[0];
  return first ? { userId: user.id, ...first } : null;
}

async function load(): Promise<Partial<Saved>> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const saved = JSON.parse(raw) as Saved;
    // Sample dates are relative to today, so a new day starts fresh. The language is kept.
    if (saved.day !== dayOf(new Date())) return { language: saved.language };
    return saved;
  } catch {
    return {};
  }
}

/** Shows nothing until the saved data is read, so people are not sent to sign-in by mistake. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Partial<Saved> | null>(null);
  useEffect(() => {
    load().then(setSaved);
  }, []);
  return saved ? <LoadedStore saved={saved}>{children}</LoadedStore> : null;
}

function LoadedStore({ saved, children }: { saved: Partial<Saved>; children: ReactNode }) {
  const [db, setDb] = useState<DB>(() => saved.db ?? createSeed(new Date()));
  const [stored, setSession] = useState<Session | null>(saved.session ?? null);
  const session = useMemo(() => validSession(db, stored), [db, stored]);
  const [language, setLanguage] = useState<Language>(saved.language ?? 'en');
  const dbRef = useRef(db);

  useEffect(() => {
    // Photos picked in a browser are too large to save, so they last until the page is reloaded.
    const complaints = db.complaints.map((c) => ({ ...c, photos: savable(c.photos) }));
    const users = db.users.map((u) => (u.student?.checkIn || u.student?.checkOut ? withoutBrowserPhotos(u) : u));
    const data: Saved = { db: { ...db, complaints, users }, session, language, day: dayOf(new Date()) };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
  }, [db, session, language]);

  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = language;
  }, [language]);

  const store = useMemo<Store>(() => {
    /** Applies a change to a copy, so React sees new data and a failed rule leaves nothing half done. */
    const change = <T,>(fn: (draft: DB) => T): T => {
      const draft = JSON.parse(JSON.stringify(dbRef.current)) as DB;
      const result = fn(draft);
      dbRef.current = draft;
      setDb(draft);
      return result;
    };
    const open = (userId: ID) => {
      const user = dbRef.current.users.find((u) => u.id === userId);
      const first = user && contextsFor(user)[0];
      if (first) setSession({ userId, ...first });
    };
    const notify = (draft: DB, n: Pick<AppNotification, 'userId' | 'kind' | 'text' | 'params'>) =>
      draft.notifications.push({ ...n, id: newId('n'), at: new Date().toISOString(), read: false });

    return {
      db,
      session,
      language,
      setLanguage,
      openSample: open,
      signIn: (contact, code) => {
        const user = findAccount(dbRef.current, contact);
        if (!user || !contextsFor(user).length || code.trim() !== DEMO_CODE) return false;
        open(user.id);
        return true;
      },
      signOut: () => setSession(null),
      switchContext: (context) => {
        const user = dbRef.current.users.find((u) => u.id === session?.userId);
        if (user && canUse(user, context)) setSession({ userId: user.id, ...context });
      },
      join: (code, phone) => {
        const result = change((draft) => {
          const joined = acceptInvitation(draft, code, phone, newId('u'), new Date());
          if ('user' in joined) {
            const hostel = draft.hostels.find((h) => h.id === joined.user.assignments[0].hostelIds[0])!;
            notify(draft, { userId: joined.user.id, kind: 'account', text: 'welcome', params: { hostel: hostel.name } });
          }
          return joined;
        });
        if ('problem' in result) return result.problem;
        open(result.user.id);
        return null;
      },
      requestPhoneChange: (email, code, newPhone) => {
        const user = email.includes('@') ? findAccount(dbRef.current, email) : undefined;
        if (!user || code.trim() !== DEMO_CODE) return 'badCode';
        if (!isValidPhone(newPhone)) return 'badPhone';
        if (findAccount(dbRef.current, newPhone)) return 'taken';
        const phone = normalizePhone(newPhone);
        change((draft) => {
          draft.phoneChanges = draft.phoneChanges.filter((r) => r.userId !== user.id);
          draft.phoneChanges.push({ id: newId('p'), userId: user.id, newPhone: phone, at: new Date().toISOString(), status: 'waiting' });
          for (const approver of phoneChangeApprovers(draft, user)) {
            notify(draft, { userId: approver.id, kind: 'account', text: 'phoneChange', params: { name: user.name, phone } });
          }
        });
        return null;
      },
      register: (input, code) => {
        if (code === undefined) return checkSignUp(dbRef.current, input);
        if (code.trim() !== DEMO_CODE) return 'badCode';
        return change((draft) => signUp(draft, { now: new Date(), newId }, input));
      },
      run: (action, ...args) =>
        change((draft) => {
          if (!session) throw new Error('Sign in first');
          return action(draft, { userId: session.userId, role: session.role, hostelId: session.hostelId, now: new Date(), newId }, ...args);
        }),
      markRead: (id) =>
        change((draft) => {
          const n = draft.notifications.find((x) => x.id === id && x.userId === session?.userId);
          if (n) n.read = true;
        }),
      markAllRead: () =>
        change((draft) => {
          for (const n of draft.notifications) if (n.userId === session?.userId) n.read = true;
        }),
      toggleMute: (kind) =>
        change((draft) => {
          if (!session || !canMute(kind)) return;
          const muted = draft.muted[session.userId] ?? [];
          draft.muted[session.userId] = muted.includes(kind) ? muted.filter((k) => k !== kind) : [...muted, kind];
        }),
      reset: () => {
        dbRef.current = createSeed(new Date());
        setDb(dbRef.current);
        setSession(null);
      },
    };
  }, [db, session, language]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}

/** The signed-in person, their current role and hostels. Use only on screens behind sign-in. */
export function useMe() {
  const { db, session } = useStore();
  return useMemo(() => {
    const user = db.users.find((u) => u.id === session?.userId);
    if (!session || !user) return null;
    const held = user.assignments.find((a) => a.role === session.role)?.hostelIds ?? [];
    const institution = institutionFor(db, user, session.role);
    const hostels = db.hostels.filter((h) => (session.hostelId === 'all' ? held.includes(h.id) : h.id === session.hostelId));
    const notifications = visibleNotifications(db, user.id);
    return { user, role: session.role, hostelId: session.hostelId, institution, hostels, contexts: contextsFor(user), notifications, unread: notifications.filter((n) => !n.read).length };
  }, [db, session]);
}
