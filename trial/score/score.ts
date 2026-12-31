/** Usage: npm run score -- <folder with register.csv and the logs> */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { makeReport } from './report.ts';
import { readRegister, type Log } from './rules.ts';

const stop = (why: string): never => {
  console.error(why);
  process.exit(1);
};

const folder = resolve(process.argv[2] ?? stop('Say which folder: npm run score -- trial-data'));
const registerFile = join(folder, 'register.csv');
if (!existsSync(registerFile)) stop(`There is no register.csv in ${folder}`);

const { crossings, problems } = readRegister(readFileSync(registerFile, 'utf8'));
if (problems.length) stop(`Please correct register.csv first:\n${problems.join('\n')}`);

const logs = readdirSync(folder)
  .filter((f) => f.endsWith('.json'))
  .map((f) => {
    try {
      const log = JSON.parse(readFileSync(join(folder, f), 'utf8')) as Log & { format: number };
      if (log.format !== 1 || !Array.isArray(log.log)) throw new Error('not a trial log');
      return log;
    } catch (e) {
      return stop(`${f} cannot be read: ${e instanceof Error ? e.message : e}`);
    }
  });
if (!logs.length) stop(`There are no logs (.json files) in ${folder}`);

const { text, csv } = makeReport(logs, crossings);
writeFileSync(join(folder, 'report.md'), `${text}\n`);
writeFileSync(join(folder, 'details.csv'), csv);
console.log(`${text}\nSaved as report.md and details.csv in ${folder}`);
