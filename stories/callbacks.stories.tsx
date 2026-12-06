import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import Callbacks from "./callback/callbacks";

const meta = { title: "callbacks" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Callback: Story = { name: "callback", render: () => <Callbacks /> };
