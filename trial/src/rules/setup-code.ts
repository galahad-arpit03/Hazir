/** One line of text that carries the boundary from the first phone to all the others. */
import { checkSetup, type LatLng, type Setup } from './place.ts';

const HEAD = 'HAZIRTRIAL1';

const sum = (text: string) => {
  let h = 5381;
  for (const ch of text) h = (h * 33 + ch.codePointAt(0)!) >>> 0;
  return h.toString(36);
};
const pack = (points: LatLng[]) => points.map((p) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`).join(';');
const unpack = (text: string) => (text ? text.split(';').map((p) => p.split(',').map(Number)).map(([lat, lng]) => ({ lat, lng })) : []);

export const cleanName = (name: string) => name.replace(/[|\s]+/g, ' ').trim().slice(0, 40);

export function writeCode(setup: Setup) {
  const body = [HEAD, cleanName(setup.name), pack(setup.hostel), pack(setup.campus)].join('|');
  return `${body}|${sum(body)}`;
}

/** Accepts the code with other words around it, as in a forwarded message. */
export function readCode(text: string): Setup | null {
  const flat = text.replace(/\s*\n\s*/g, ' ');
  const found = flat.match(/HAZIRTRIAL1\|([^|]*)\|([-\d.,;]*)\|([-\d.,;]*)\|([a-z0-9]+)/);
  if (!found) return null;
  const [all, name, hostel, campus, check] = found;
  if (sum(all.slice(0, all.lastIndexOf('|'))) !== check) return null;
  const setup = { name, hostel: unpack(hostel), campus: unpack(campus) };
  return [...setup.hostel, ...setup.campus].every((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)) && !checkSetup(setup) ? setup : null;
}
