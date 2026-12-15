// Application settings. Values are read when accessed, so call loadEnvironment()
// (src/config/store.js) before requiring modules that use them.

const paths = require('./paths');
const pkg = require('../../package.json');

const settings = {
  app: {
    name: 'Fuenzer Bot',
    version: pkg.version,
    get port() {
      return Number(process.env.PORT) || 3000;
    },
    get env() {
      return process.env.NODE_ENV || 'development';
    },
  },

  whatsapp: {
    get sessionDir() {
      return paths.waSession();
    },
    get phoneNumber() {
      return process.env.WA_PHONE_NUMBER;
    },
  },

  google: {
    get tokenPath() {
      return `${paths.credentials()}/google-token.json`;
    },
    get serviceAccountPath() {
      return `${paths.credentials()}/service-account.json`;
    },
  },

  paths: {
    get temp() {
      return paths.temp();
    },
    get downloads() {
      return paths.downloads();
    },
    get credentials() {
      return paths.credentials();
    },
  },
};

module.exports = settings;
