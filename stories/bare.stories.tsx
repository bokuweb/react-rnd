import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import BareExample from "./bare/bare";

const meta = { title: "bare" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Bare: Story = { name: "bare", render: () => <BareExample /> };
