module.exports = {
  stories: ["../stories/index.tsx"],
  addons: ["@storybook/addon-actions", "@storybook/addon-links"],
  staticDirs: ["./static"],
  webpackFinal(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      "react-draggable$": require.resolve("react-draggable"),
    };
    return config;
  },
};
