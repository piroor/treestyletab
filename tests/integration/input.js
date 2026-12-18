/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Controls input.ps1, which sends real mouse and keyboard input.
import path from 'path';
import readline from 'readline';
import { toFirefoxPath, spawnPowerShell, runPowerShell } from '../lib/firefox.js';

const scriptArgs = name => ['-ExecutionPolicy', 'Bypass', '-File', toFirefoxPath(path.join(import.meta.dirname, name))];

const TOUCHED = /moved by someone else/;

function startInput() {
  const child = spawnPowerShell(scriptArgs('input.ps1'), { stdio: ['pipe', 'pipe', 'inherit'] });
  const waiting = [];
  readline.createInterface({ input: child.stdout }).on('line', line => waiting.shift()?.resolve(line));
  child.on('exit', () => waiting.splice(0).forEach(({ reject }) => reject(new Error('input.ps1 exited'))));
  const input = {
    // the reason why all of remaining tests must not be run
    aborted: null,
    async send(...args) {
      const line = await new Promise((resolve, reject) => {
        waiting.push({ resolve, reject });
        child.stdin.write(`${args.join(' ')}\n`);
      });
      if (line.startsWith('ok'))
        return line.slice(3);
      if (TOUCHED.test(line))
        input.aborted = line;
      throw new Error(line);
    },
    close: () => new Promise(resolve => {
      child.on('exit', resolve);
      child.stdin.end();
    }),
  };
  return input;
}

// Shows a window which accepts no drop. Returns its process ID, and a function
// to close it.
async function showShield({ x, y, width, height }) {
  const child = spawnPowerShell(
    [...scriptArgs('shield.ps1'), '-x', x, '-y', y, '-width', width, '-height', height].map(String),
    { stdio: ['ignore', 'pipe', 'inherit'] }
  );
  const processId = await new Promise((resolve, reject) => {
    readline.createInterface({ input: child.stdout }).on('line', line => resolve(Number(line.split(' ')[1])));
    child.on('exit', () => reject(new Error('cannot show the shield window')));
  });
  return {
    processId,
    close: () => runPowerShell(`Stop-Process -Id ${processId} -Force -ErrorAction SilentlyContinue`),
  };
}

const processName = processId => runPowerShell(`(Get-Process -Id ${processId} -ErrorAction SilentlyContinue).ProcessName`);

// the process of Firefox using the profile, which has windows
function findFirefoxProcess(profileName) {
  return Number(runPowerShell(`Get-CimInstance Win32_Process -Filter "Name='firefox.exe'" | Where-Object { $_.CommandLine -like '*${profileName}*' } | ForEach-Object { Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue } | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1 -ExpandProperty Id`));
}

export { startInput, showShield, processName, findFirefoxProcess };
