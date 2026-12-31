// Settings live in app.json. The public web demo sits in a subfolder, so it passes that path in.
module.exports = ({ config }) => {
  const baseUrl = process.env.HAZIR_WEB_BASE;
  return baseUrl ? { ...config, experiments: { ...config.experiments, baseUrl } } : config;
};
