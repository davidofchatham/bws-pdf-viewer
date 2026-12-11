// Fail when package.json is not in JSON.stringify's two-space layout, so a stray
// edit to its spacing cannot land unseen. Run by `npm run lint`.
import { readFileSync } from 'node:fs';

const raw = readFileSync('package.json', 'utf8').replace(/\r\n/g, '\n');
if (raw !== JSON.stringify(JSON.parse(raw), null, 2) + '\n') {
  console.error('package.json is not formatted as JSON.stringify(json, null, 2) would write it.');
  process.exit(1);
}
