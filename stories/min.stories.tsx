import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import MinUncontrolledExample from "./min/uncontrolled";

const meta = { title: "min" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const MinUncontrolled: Story = { name: "min uncontrolled", render: () => <MinUncontrolledExample /> };
