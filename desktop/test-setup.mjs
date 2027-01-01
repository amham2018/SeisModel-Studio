// Windows only. Installs the program without questions, opens a project by its file type, and removes it again.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)),wait=ms=>new Promise(r=>setTimeout(r,ms)),version=readFileSync(join(here,'../src/version.txt'),'utf8').trim();
const shell=c=>{const r=spawnSync('powershell',['-NoProfile','-Command',c],{encoding:'utf8',cwd:here});if(r.stderr)console.log(r.stderr.slice(0,600));return r.stdout.trim()};
const home=process.env.LOCALAPPDATA,place=join(home,'Programs','SeisModel Studio'),menu=join(process.env.APPDATA,'Microsoft/Windows/Start Menu/Programs/SeisModel Studio.lnk');
const run=(file,...a)=>spawnSync(file,a,{timeout:120000}).status;
assert.equal(run(join(here,'SeisModel-Studio-Setup.exe'),'/VERYSILENT','/SUPPRESSMSGBOXES','/CURRENTUSER','/NORESTART'),0,'Installs');
assert(existsSync(join(place,'SeisModel-Studio.exe')),'The program is in '+place);assert(existsSync(menu),'Start menu');
// A double click on a project starts the program with this project.
mkdirSync(join(here,'shots'),{recursive:true});const file=join(here,'shots','Double click.txt'),project=file.replace('.txt','.seismodel');
writeFileSync(project,readFileSync(shell(`(Get-ChildItem shots -Recurse -Filter 'Untitled model.seismodel' | Select-Object -First 1).FullName`)));
shell(`Invoke-Item -LiteralPath '${project}'`);let name='';
for(let i=0;i<60&&!/^Salt test/.test(name);i++){await wait(1000);name=shell(`(Get-Process SeisModel-Studio -ErrorAction SilentlyContinue | Where-Object {$_.MainWindowTitle}).MainWindowTitle`)}
assert(name.startsWith('Salt test')&&name.endsWith('SeisModel Studio '+version),'Opened by its type: '+name);
assert(existsSync(join(home,'SeisModel Studio','program.json')),'Data of the installed program');assert(!existsSync(join(place,'SeisModel Studio data')));
shell(`Get-Process SeisModel-Studio | ForEach-Object {$_.CloseMainWindow()}`);for(let i=0;i<20&&shell(`(Get-Process SeisModel-Studio -ErrorAction SilentlyContinue).Count`)!==''&&i<20;i++)await wait(1000);await wait(2000);
assert.equal(run(join(place,'unins000.exe'),'/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART'),0,'Uninstalls');for(let i=0;i<20&&existsSync(join(place,'SeisModel-Studio.exe'));i++)await wait(1000);
assert(!existsSync(join(place,'SeisModel-Studio.exe')),'The program is gone');assert(!existsSync(menu));assert.equal(shell(`Test-Path 'HKCU:\\Software\\Classes\\SeisModelStudio.Project'`),'False');assert(existsSync(join(home,'SeisModel Studio')),'The user keeps the data');
console.log('Installer passed');
