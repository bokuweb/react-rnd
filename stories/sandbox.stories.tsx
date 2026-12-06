import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import SandboxBodySizeToMaxWidth from "./sandbox/bodysize-to-maxwidth";
import SandboxLockAspectRatioWithBounds from "./sandbox/lock-aspect-ratio-with-bounds";
import Issue622Example from "./sandbox/issue-622";

const meta = { title: "sandbox" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const BodySizeApplyToMaxwidth: Story = {
  name: "body size apply to maxwidth",
  render: () => <SandboxBodySizeToMaxWidth />,
};

export const LockAspectRatioWithBounds: Story = {
  name: "lock aspect ratio with bounds",
  render: () => <SandboxLockAspectRatioWithBounds />,
};

export const Issue622: Story = {
  name: "issue622",
  parameters: { __id: "sandbox--issue622" },
  render: () => <Issue622Example />,
};
