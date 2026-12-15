const crypto = require('crypto');

/**
 * Constant-time check of the release webhook secret.
 * An unset or empty expected secret always fails, so the webhook is closed until configured.
 */
function isWebhookSecretValid(received, expected) {
  if (typeof expected !== 'string' || expected.length === 0) return false;
  if (typeof received !== 'string' || received.length === 0) return false;
  const a = crypto.createHash('sha256').update(received).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = { isWebhookSecretValid };
