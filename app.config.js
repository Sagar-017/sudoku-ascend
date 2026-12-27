// Extends app.json. EXPO_BASE_URL lets the web build live in a sub-folder,
// e.g. EXPO_BASE_URL=/sudoku-ascend for https://<user>.github.io/sudoku-ascend/
module.exports = ({ config }) => {
  const baseUrl = process.env.EXPO_BASE_URL;
  if (!baseUrl) return config;
  return { ...config, experiments: { ...config.experiments, baseUrl } };
};
