/** Adding many students at once from a CSV file or cells copied from Excel (README section 8). */
import { office } from './admin.ts';
import { audit, type Ctx } from './student.ts';
import type { DB, ID } from './types.ts';
import { inviteStudent, vacantBeds, type AddProblem } from './warden.ts';

export const COLUMNS = ['name', 'phone', 'rollNo', 'course', 'year', 'under18', 'guardianName', 'guardianPhone', 'room', 'bed'] as const;
type Column = (typeof COLUMNS)[number];
export type ImportRow = Record<Column, string>;

/** The template's headings. Spelling is matched without case, spaces or punctuation. */
export const HEADINGS: Record<Column, string> = {
  name: 'Name',
  phone: 'Phone',
  rollNo: 'Roll number',
  course: 'Course',
  year: 'Year',
  under18: 'Under 18',
  guardianName: 'Guardian name',
  guardianPhone: 'Guardian phone',
  room: 'Room',
  bed: 'Bed',
};
const ALIASES: Record<string, Column> = { studentname: 'name', fullname: 'name', mobile: 'phone', mobilenumber: 'phone', phonenumber: 'phone', rollno: 'rollNo', roll: 'rollNo', guardian: 'guardianName', guardianmobile: 'guardianPhone', roomno: 'room', roomnumber: 'room' };
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const columnOf = (heading: string) => COLUMNS.find((c) => plain(HEADINGS[c]) === plain(heading)) ?? ALIASES[plain(heading)];

/** Splits text into cells. Quotes may hold separators, line breaks and doubled quotes. */
export function parseCells(text: string): string[][] {
  const clean = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const first = clean.split('\n', 1)[0];
  const separator = first.includes('\t') ? '\t' : first.includes(';') && !first.includes(',') ? ';' : ',';
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (clean[i + 1] === '"') cell += clean[++i];
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === separator || c === '\n') {
      rows[rows.length - 1].push(cell.trim());
      cell = '';
      if (c === '\n') rows.push([]);
    } else cell += c;
  }
  rows[rows.length - 1].push(cell.trim());
  return rows.filter((r) => r.some(Boolean));
}

export const MAX_IMPORT = 500;

export function readStudents(text: string): { rows: ImportRow[] } | { problem: 'empty' | 'headings' | 'tooMany' } {
  const [headings, ...lines] = parseCells(text);
  if (!headings || !lines.length) return { problem: 'empty' };
  const columns = headings.map(columnOf);
  if (!(['name', 'phone', 'rollNo'] as const).every((c) => columns.includes(c))) return { problem: 'headings' };
  if (lines.length > MAX_IMPORT) return { problem: 'tooMany' };
  return { rows: lines.map((line) => Object.fromEntries(COLUMNS.map((c) => [c, columns.includes(c) ? (line[columns.indexOf(c)] ?? '') : ''])) as ImportRow) };
}

export type RowProblem = AddProblem | 'year' | 'full';
export interface CheckedRow {
  row: ImportRow;
  room: string;
  bed: string;
  code: string;
  problem: RowProblem | null;
}

const isYes = (s: string) => /^(y|yes|true|1|haan|हाँ)$/i.test(s.trim());

/**
 * Invites the students one by one, so two rows cannot take the same bed, phone or roll number. Rows without a room
 * get the next vacant bed; rows that name a bed are placed first, so an automatic choice never takes it.
 */
export function importStudents(db: DB, ctx: Ctx, hostelId: ID, rows: ImportRow[], makeCode: () => string): CheckedRow[] {
  if (!office(db, ctx).hostelIds.includes(hostelId)) throw new Error('This hostel belongs to someone else');
  const here = { ...ctx, hostelId };
  const result: CheckedRow[] = [];
  const order = rows.map((_, i) => i).sort((a, b) => Number(!rows[a].room) - Number(!rows[b].room) || a - b);
  for (const i of order) {
    const row = rows[i];
    const free = vacantBeds(db, hostelId, ctx.now).find((b) => (!row.room || b.room === row.room) && (!row.bed || b.bed === row.bed.toUpperCase()));
    const room = row.room || (free?.room ?? '');
    const bed = row.bed.toUpperCase() || (free?.bed ?? '');
    const year = row.year ? Number(row.year) : 1;
    const code = makeCode();
    const problem: RowProblem | null = !Number.isInteger(year) || year < 1 || year > 10 ? 'year' : inviteStudent(db, here, { name: row.name, phone: row.phone, rollNo: row.rollNo, course: row.course, year, under18: isYes(row.under18), guardian: { name: row.guardianName, phone: row.guardianPhone }, room, bed, code });
    result[i] = { row, room, bed, code, problem: problem === 'bed' && !row.room ? 'full' : problem };
  }
  const added = result.filter((r) => !r.problem).length;
  if (added) audit(db, ctx, { hostelId }, 'studentsImported', String(added));
  return result;
}

/** Tries the import on a copy, so the admin can review every row before anything is saved. */
export const previewImport = (db: DB, ctx: Ctx, hostelId: ID, rows: ImportRow[]) => importStudents(JSON.parse(JSON.stringify(db)) as DB, ctx, hostelId, rows, () => 'PREVIEW');
