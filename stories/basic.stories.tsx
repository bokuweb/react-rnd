import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import BasicUncontrolled from "./basic/uncontrolled";
import BasicControlled from "./basic/controlled";
import BasicMultiUncontrolled from "./basic/multi-uncontrolled";
import BasicMultiControlled from "./basic/multi-controlled";

const meta = { title: "basic" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Uncontrolled: Story = { name: "uncontrolled", render: () => <BasicUncontrolled /> };

export const Controlled: Story = { name: "controlled", render: () => <BasicControlled /> };

export const MultiUncontrolled: Story = { name: "multi uncontrolled", render: () => <BasicMultiUncontrolled /> };

export const MultiControlled: Story = { name: "multi controlled", render: () => <BasicMultiControlled /> };
