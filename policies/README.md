# Fuenzer Bot Security Policy Pack

Reusable policy configuration enforced in code (`src/services/securityPolicyService.js`) before any Swytchcode tool executes — independent of the LLM prompt.

## What `default-policy.json` Enforces

- **Blocked destructive patterns (`blocked_tool_patterns`)**: Hard-blocks bulk/irreversible actions (`delete_all`, `bulk_delete`, `purge`, `wipe`, `destroy_account`, etc.) before approval or execution.
- **Vendor allow/block lists (`allowed_vendors`, `blocked_vendors`)**: Restricts which Swytchcode apps may run on top of `<data dir>/swytchcode/.swytchcode/tooling.json`.
- **Spending caps (`spending_cap`)**: Enforces both `per_call` and cumulative `daily_total` limits per tenant (persisted in `<data dir>/security-spend.json`) to block split-transaction (*death by a thousand cuts*) attacks across turns or restarts.
- **Rate limits (`rate_limit`)**: Sliding 1-minute burst limit per tenant, paired with `SWYTCHCODE_USER_DAILY_LIMIT`.
- **Prompt-injection detection (`prompt_injection_patterns`)**: Flags suspicious instructions inside write inputs and untrusted read outputs (*poisoned inbox*).
- **Tamper-resistant audit log (`audit_log`)**: Appends every blocked or suspicious event to `<data dir>/security-audit.jsonl` (not exposed to any LLM tool).
- **Automatic Gmail alerting (`alert_email`)**: Sends an alert email to `SECURITY_ALERT_EMAIL` via Swytchcode's Gmail tool (`gmail.user.send.create1`) directly from code (bypassing the LLM), with per-rule deduplication so attackers cannot flood the inbox.

## Usage

Override the default pack with `SECURITY_POLICY_FILE=/path/to/policy.json` and set `SECURITY_ALERT_EMAIL=owner@example.com` in `~/.fuenzer-bot/.env`.

The `policies/` folder is published with the npm package and copied into the Docker image. If the default file cannot be read, `loadPolicy()` uses a bundled copy of the same pack so destructive tools and spending caps stay blocked. An unreadable custom `SECURITY_POLICY_FILE` fails closed: every integration tool call is refused until the file is fixed.

Run the attack test suite against the policy engine:

```bash
node --test tests/config/agentAttacks.test.js
node --test tests/config/securityPolicy.test.js
```
