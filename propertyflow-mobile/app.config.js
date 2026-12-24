module.exports = ({ config }) => ({
  ...config,
  plugins: [...(config.plugins ?? []), 'expo-asset'],
  android: {
    ...config.android,
    usesCleartextTraffic: process.env.PROPERTYFLOW_ALLOW_HTTP === 'true',
  },
});
