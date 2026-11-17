// Test-only side effect: prompt-data fixes its data folder from process.cwd()
// when it is first imported, and the repo-root `bun test` runs one level above
// the app. Import this first in any test that loads library data.
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../../..', import.meta.url)));
