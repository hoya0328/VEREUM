import { fileURLToPath } from 'node:url';
import { loadHostingOwnerCheck } from '../deployment/sites/ownership.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
try {
  console.log(JSON.stringify(loadHostingOwnerCheck(root)));
} catch (error) {
  console.error(`${error.code ?? 'HOSTING_CONFIGURATION'}: ${error.message}`);
  process.exitCode = 1;
}
