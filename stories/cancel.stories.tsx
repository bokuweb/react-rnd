import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import CancelExample from "./cancel/cancel";

const meta = { title: "cancel" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Cancel: Story = { name: "cancel", render: () => <CancelExample /> };
