import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import ResizeHandleComponentExample from "./customization/resizeHandleComponent";

const meta = { title: "customization" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const ResizeHandleComponent: Story = {
  name: "resizeHandleComponent",
  parameters: { __id: "customization--resizehandlecomponent" },
  render: () => <ResizeHandleComponentExample />,
};
