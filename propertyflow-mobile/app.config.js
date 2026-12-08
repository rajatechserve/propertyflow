module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    usesCleartextTraffic: process.env.PROPERTYFLOW_ALLOW_HTTP === 'true',
  },
});
