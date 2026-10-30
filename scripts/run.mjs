import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireSupportedNode } from '../server/runtime.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
let executable=process.execPath;
try { requireSupportedNode(); }
catch {
  const version=readFileSync(resolve(root,'.node-version'),'utf8').trim();
  const local=resolve(root,'.runtime',`node-v${version}-win-x64`,'node.exe');
  if(process.platform!=='win32'||!/^24\.\d+\.\d+$/.test(version)||!existsSync(local)) {
    console.error('보안 패치된 Node 24.x가 필요합니다. Windows: powershell -File scripts/install-node-runtime.ps1');
    process.exit(1);
  }
  const result=spawnSync(local,['--version'],{encoding:'utf8'});
  if(result.status!==0)throw new Error('VEREUM Node runtime could not start');
  requireSupportedNode(result.stdout.trim().replace(/^v/,''));
  executable=local;
}
const child=spawn(executable,process.argv.slice(2),{cwd:root,stdio:'inherit',windowsHide:true});
child.on('error',error=>{console.error(error.message);process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??1;});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
