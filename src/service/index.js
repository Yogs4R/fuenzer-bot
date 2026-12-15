const { pm2Backend } = require('./pm2');
const { systemdBackend } = require('./systemd');
const constants = require('./constants');

const BACKENDS = { pm2: pm2Backend, systemd: systemdBackend };

module.exports = { BACKENDS, ...constants };
