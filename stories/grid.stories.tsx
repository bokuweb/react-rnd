import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import GridResize from "./grid/resize";
import GridDrag from "./grid/drag";
import GridBoth from "./grid/both";

const meta = { title: "grid" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Resize: Story = { name: "resize", render: () => <GridResize /> };

export const Drag: Story = { name: "drag", render: () => <GridDrag /> };

export const Both: Story = { name: "both", render: () => <GridBoth /> };
