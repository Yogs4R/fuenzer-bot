const pc = require('picocolors');

const ok = (msg) => console.log(`${pc.green('✔')} ${msg}`);
const fail = (msg) => console.log(`${pc.red('✖')} ${msg}`);
const warn = (msg) => console.log(`${pc.yellow('!')} ${msg}`);
const info = (msg) => console.log(`${pc.cyan('▸')} ${msg}`);
const hint = (msg) => console.log(`  ${pc.dim('→')} ${msg}`);

function fmtUptime(s) {
  if (s === undefined) return '-';
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  return h ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
}

/** Load @clack/prompts (ESM-only) from CommonJS. */
async function prompts() {
  return import('@clack/prompts');
}

module.exports = { pc, ok, fail, warn, info, hint, fmtUptime, prompts };
