const $ = (id) => document.getElementById(id);
const RULES = [
  [/\b(uname|lscpu|nproc|free)\b|\/proc\/cpuinfo/, 'T1082 System Information Discovery'],
  [/\b(whoami|id|who)\b/, 'T1033 System Owner/User Discovery'],
  [/\/etc\/passwd/, 'T1087.001 Local Account Discovery'],
  [/\b(wget|curl|tftp|scp)\b/, 'T1105 Ingress Tool Transfer'],
  [/\bchmod\b/, 'T1222.002 File Permissions Modification'],
  [/\bcrontab\b|\/etc\/cron/, 'T1053.003 Scheduled Task: Cron'],
  [/authorized_keys/, 'T1098.004 SSH Authorized Keys'],
  [/history -c|unset HISTFILE|\.bash_history/, 'T1070.003 Clear Command History'],
];
const add = (map, k) => map.set(k, (map.get(k) || 0) + 1);
const ranked = (map) => [...map].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, n]) => `${k} (${n})`);
function card(title, items) {
  const d = document.createElement('div'); d.className = 'card';
  const h = document.createElement('h3'); h.textContent = title; d.append(h);
  for (const t of items.length ? items : ['None']) { const p = document.createElement('p'); p.textContent = t; d.append(p); }
  return d;
}
$('sample').onclick = async () => { $('input').value = await (await fetch('sample.json')).text(); $('run').onclick(); };
$('run').onclick = () => {
  const ips = new Map(), logins = new Map(), tech = new Map(), commands = [], files = [];
  let read = 0, failed = 0;
  for (const line of $('input').value.split('\n')) {
    let e; try { e = JSON.parse(line); } catch { continue; }
    const kind = String(e?.eventid || ''); if (!kind) continue; read++;
    if (kind === 'cowrie.session.connect') add(ips, e.src_ip);
    else if (kind.startsWith('cowrie.login.')) { add(logins, `${e.username} / ${e.password}`); if (kind.endsWith('failed')) failed++; }
    else if (kind === 'cowrie.command.input') { commands.push(String(e.input)); RULES.forEach(([re, name]) => re.test(e.input) && add(tech, name)); }
    else if (kind === 'cowrie.session.file_download') files.push(String(e.url || e.shasum));
  }
  if (failed >= 5) tech.set('T1110 Brute Force', failed);
  $('status').textContent = read ? `Read ${read} events. ${failed} failed logins.` : 'No Cowrie events found in that text.';
  $('out').replaceChildren(...(read ? [card('Attacker addresses', ranked(ips)), card('Passwords tried', ranked(logins)), card('Techniques (MITRE ATT&CK)', ranked(tech)), card('Commands typed', commands.slice(0, 30)), card('Files fetched', files.slice(0, 10))] : []));
};
