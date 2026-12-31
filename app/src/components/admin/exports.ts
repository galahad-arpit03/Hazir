import { allStudents, auditOf, recordExport } from '@/data/admin';
import { complaintStatus, leaveState } from '@/data/student';
import { useMe, useStore } from '@/data/store';
import { toCsv } from '@/data/warden';
import { useT, type TKey } from '@/i18n';
import { addDays, dayOf } from '@/lib/dates';
import { saveCsv } from '@/lib/save-file';
import { useFeedback } from '../ui';

interface Export {
  name: string;
  label: string;
  rows: () => string[][];
}

/** The lists an admin can take out, for the hostels in view. Private reports are never among them. */
export function useExports(days: number) {
  const { db, run, language } = useStore();
  const me = useMe();
  const { toast } = useFeedback();
  const t = useT();
  const now = new Date();
  const since = addDays(dayOf(now), -days + 1);
  const ids = me?.hostels.map((h) => h.id) ?? [];
  const hostelName = (id?: string) => db.hostels.find((h) => h.id === id)?.name ?? '';
  const user = (id: string) => db.users.find((u) => u.id === id);
  const when = (iso: string) => new Date(iso).toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN');
  const head = (...keys: TKey[]) => keys.map((key) => t(key));

  const exports: Export[] = [
    {
      name: 'students',
      label: t('reports.saveStudents'),
      rows: () => [
        head('invite.hostel', 'invite.room', 'room.bed', 'add.name', 'add.rollNo', 'student.phone', 'student.course', 'add.year', 'add.guardianName', 'add.guardianPhone', 'room.fees', 'inst.status'),
        ...allStudents(db, ids).map(({ user: u, hostel }) => [hostel.name, u.room ?? '', u.student.bed, u.name, u.student.rollNo, u.phone, u.student.course, String(u.student.year), u.student.guardian.name, u.student.guardian.phone, u.student.fees.map((x) => t(`room.fee.${x.status}`)).join(' / '), t(`student.stage.${u.student.stage}`)]),
      ],
    },
    {
      name: 'leave',
      label: t('reports.saveLeave'),
      rows: () => [
        head('invite.hostel', 'invite.room', 'add.name', 'leave.from', 'leave.to', 'leave.destination', 'inst.status', 'reports.decidedBy'),
        ...db.leaves.filter((l) => ids.includes(l.hostelId) && l.to >= since).map((l) => [hostelName(l.hostelId), user(l.userId)?.room ?? '', user(l.userId)?.name ?? '', l.from, l.to, l.destination, t(`leave.state.${leaveState(db, l, now)}`), l.decidedBy ?? '']),
      ],
    },
    {
      name: 'complaints',
      label: t('reports.saveComplaints'),
      rows: () => [
        head('invite.hostel', 'invite.room', 'leave.type', 'complaint.text', 'complaint.raised', 'inst.status', 'complaint.assignee'),
        ...db.complaints.filter((c) => ids.includes(c.hostelId) && dayOf(new Date(c.createdAt)) >= since).map((c) => [hostelName(c.hostelId), c.room, t(`complaint.cat.${c.category}`), c.text, when(c.createdAt), t(`complaint.status.${complaintStatus(c, now)}`), c.assignee ?? '']),
      ],
    },
    {
      name: 'audit',
      label: t('reports.saveAudit'),
      rows: () => [
        head('common.time', 'add.name', 'invite.role', 'reports.action', 'reports.about', 'invite.hostel'),
        ...(me?.institution ? auditOf(db, me.institution.id, me.hostelId === 'all' ? undefined : ids) : []).filter((a) => dayOf(new Date(a.at)) >= since).map((a) => [when(a.at), a.by, t(`role.${a.role}`), t(`audit.${a.action}`), a.about, hostelName(a.hostelId)]),
      ],
    },
  ];

  const save = async (e: Export) => {
    try {
      await saveCsv(`hazir-${e.name}-${dayOf(now)}.csv`, toCsv(e.rows()));
      run(recordExport, e.label);
    } catch {
      toast(t('head.error'), 'danger');
    }
  };
  return { exports, save };
}
