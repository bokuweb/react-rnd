import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  framework: "@storybook/react-vite",
  staticDirs: ["./public"],
  stories: ["../stories/**/*.stories.tsx"],
};

export default config;
