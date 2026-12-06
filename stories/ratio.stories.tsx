import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import LockAspectRatioBasic from "./lock-aspect-ratio/basic";

const meta = { title: "ratio" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const LockAspectRatio: Story = { name: "lock aspect ratio", render: () => <LockAspectRatioBasic /> };
