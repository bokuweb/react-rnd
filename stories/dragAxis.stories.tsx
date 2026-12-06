import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import DragAxisXExample from "./dragAxis/dragAxisX";
import DragAxisYExample from "./dragAxis/dragAxisY";
import DragAxisNoneExample from "./dragAxis/dragAxisNone";

const meta = { title: "dragAxis" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const DragAxisX: Story = {
  name: "dragAxisX",
  parameters: { __id: "dragaxis--dragaxisx" },
  render: () => <DragAxisXExample />,
};

export const DragAxisY: Story = {
  name: "dragAxisY",
  parameters: { __id: "dragaxis--dragaxisy" },
  render: () => <DragAxisYExample />,
};

export const DragAxisNone: Story = {
  name: "dragAxisNone",
  parameters: { __id: "dragaxis--dragaxisnone" },
  render: () => <DragAxisNoneExample />,
};
