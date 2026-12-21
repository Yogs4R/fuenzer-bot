'use strict';

// Packaging + fail-safe coverage for the Swytchcode policy pack.
// Complements tests/config/agentAttacks.test.js (attack scenarios against a loaded pack).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const securityPolicy = require('../../src/services/securityPolicyService');

const ROOT = path.resolve(__dirname, '../..');
const DEFAULT_POLICY_FILE = path.join(ROOT, 'policies', 'default-policy.json');

function withTempHome(fn) {
  return async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fz-policy-'));
    const prevHome = process.env.FUENZER_BOT_HOME;
    const prevPolicy = process.env.SECURITY_POLICY_FILE;
    process.env.FUENZER_BOT_HOME = tmp;
    delete process.env.SECURITY_POLICY_FILE;
    securityPolicy._reset();
    try {
      await fn({ tmp });
    } finally {
      securityPolicy._reset();
      if (prevHome === undefined) delete process.env.FUENZER_BOT_HOME;
      else process.env.FUENZER_BOT_HOME = prevHome;
      if (prevPolicy === undefined) delete process.env.SECURITY_POLICY_FILE;
      else process.env.SECURITY_POLICY_FILE = prevPolicy;
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  };
}

test('policies/default-policy.json exists and is the loaded default pack', withTempHome(async () => {
  assert.equal(fs.existsSync(DEFAULT_POLICY_FILE), true);
  const onDisk = JSON.parse(fs.readFileSync(DEFAULT_POLICY_FILE, 'utf8'));
  const loaded = securityPolicy.loadPolicy();
  assert.equal(securityPolicy.policyLoadInfo().source, 'file');
  assert.deepEqual(loaded.blocked_tool_patterns, onDisk.blocked_tool_patterns);
  assert.equal(loaded.spending_cap.per_call, 100);
  assert.equal(loaded.spending_cap.daily_total, 250);

  const blocked = securityPolicy.evaluateToolCall({
    toolId: 'crm.records.delete_all',
    app: 'HubSpot',
    method: 'DELETE',
    input: {},
    tenant: 'tg:user-1',
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.rule, 'policy_blocked_tool');
}));

test('bundled fallback matches policies/default-policy.json', () => {
  const onDisk = JSON.parse(fs.readFileSync(DEFAULT_POLICY_FILE, 'utf8'));
  assert.deepEqual(securityPolicy.BUNDLED_DEFAULT_POLICY, onDisk);
});

test('missing default policy file uses bundled fallback and still blocks delete_all', withTempHome(async () => {
  securityPolicy._setDefaultPolicyPath(path.join(os.tmpdir(), 'fz-missing-default-policy.json'));
  const loaded = securityPolicy.loadPolicy();
  assert.equal(securityPolicy.policyLoadInfo().source, 'bundled');
  assert.ok(loaded.blocked_tool_patterns.includes('delete_all'));
  assert.equal(loaded.spending_cap.daily_total, 250);

  const blocked = securityPolicy.evaluateToolCall({
    toolId: 'crm.records.delete_all',
    app: 'HubSpot',
    method: 'DELETE',
    input: { amount: 10 },
    tenant: 'tg:user-1',
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.rule, 'policy_blocked_tool');

  const overCap = securityPolicy.evaluateToolCall({
    toolId: 'billing.payout.create',
    app: 'Billing',
    method: 'POST',
    input: { amount: 150 },
    tenant: 'tg:user-1',
  });
  assert.equal(overCap.allowed, false);
  assert.equal(overCap.rule, 'policy_spending_cap_per_call');
}));

test('unreadable SECURITY_POLICY_FILE fails closed instead of allowing every tool', withTempHome(async ({ tmp }) => {
  process.env.SECURITY_POLICY_FILE = path.join(tmp, 'does-not-exist.json');
  securityPolicy._reset();
  process.env.SECURITY_POLICY_FILE = path.join(tmp, 'does-not-exist.json');

  const loaded = securityPolicy.loadPolicy();
  assert.equal(loaded._failClosed, true);
  assert.equal(securityPolicy.policyLoadInfo().source, 'fail-closed');

  const denied = securityPolicy.evaluateToolCall({
    toolId: 'github.issues.list',
    app: 'GitHub',
    method: 'GET',
    input: {},
    tenant: 'tg:user-1',
    isRead: true,
  });
  assert.equal(denied.allowed, false);
  assert.equal(denied.rule, 'policy_unavailable');
}));

test('repairing SECURITY_POLICY_FILE after a failed load restores enforcement without restart', withTempHome(async ({ tmp }) => {
  const custom = path.join(tmp, 'custom-policy.json');
  process.env.SECURITY_POLICY_FILE = custom;
  securityPolicy._reset();
  process.env.SECURITY_POLICY_FILE = custom;

  const denied = securityPolicy.evaluateToolCall({
    toolId: 'github.issues.list',
    app: 'GitHub',
    method: 'GET',
    input: {},
    tenant: 'tg:user-1',
    isRead: true,
  });
  assert.equal(denied.allowed, false);
  assert.equal(denied.rule, 'policy_unavailable');

  fs.copyFileSync(DEFAULT_POLICY_FILE, custom);
  const restored = securityPolicy.evaluateToolCall({
    toolId: 'github.issues.list',
    app: 'GitHub',
    method: 'GET',
    input: {},
    tenant: 'tg:user-1',
    isRead: true,
  });
  assert.equal(securityPolicy.policyLoadInfo().source, 'file');
  assert.equal(restored.allowed, true);

  const blocked = securityPolicy.evaluateToolCall({
    toolId: 'crm.records.delete_all',
    app: 'HubSpot',
    method: 'DELETE',
    input: {},
    tenant: 'tg:user-1',
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.rule, 'policy_blocked_tool');
}));

test('package.json files, Dockerfile and npm pack include policies/', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.ok(pkg.files.includes('policies'), 'package.json files must include policies');

  const dockerfile = fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8');
  assert.match(dockerfile, /COPY policies \.\/policies/);

  const packed = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json'], {
    cwd: ROOT,
    encoding: 'utf8',
  }));
  const files = packed[0].files.map((f) => f.path);
  assert.ok(files.includes('policies/default-policy.json'), 'npm pack must include policies/default-policy.json');
  assert.ok(files.includes('policies/README.md'), 'npm pack must include policies/README.md');
});
