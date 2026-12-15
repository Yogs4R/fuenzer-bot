const fs = require('fs');
const os = require('os');
const path = require('path');

/** Run `fn` with FUENZER_BOT_HOME set to a fresh temp dir and the given env vars; restore after. */
async function withHome(env, fn) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fzbot-test-'));
  const saved = { ...process.env };
  process.env.FUENZER_BOT_HOME = home;
  for (const [k, v] of Object.entries(env || {})) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return await fn(home);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
    fs.rmSync(home, { recursive: true, force: true });
  }
}

module.exports = { withHome };
