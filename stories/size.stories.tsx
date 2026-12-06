import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import SizePercentUncontrolled from "./size/size-percent-uncontrolled";
import SizePercentControlled from "./size/size-percent-controlled";

const meta = { title: "size" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const PercentUncontrolled: Story = { name: "percent uncontrolled", render: () => <SizePercentUncontrolled /> };

export const PercentControlled: Story = { name: "percent controlled", render: () => <SizePercentControlled /> };
