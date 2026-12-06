import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import ScaleParentUnControlled from "./scale/parent-uncontrolled";
import ScaleBodyX05UnControlled from "./scale/body-uncontrolled-x0-5";
import ScaleBodyX15UnControlled from "./scale/body-uncontrolled-x1-5";
import ScaleWindowUnControlled from "./scale/window-uncontrolled";
import ScaleSelectorUnControlled from "./scale/selector-uncontrolled";
import ScaleSelectorControlled from "./scale/selector-controlled";

const meta = { title: "scale" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithParentBoundary: Story = { name: "with parent boundary", render: () => <ScaleParentUnControlled /> };

export const X0_5WithBodyBoundary: Story = {
  name: "x0.5 with body boundary",
  parameters: { __id: "scale--x0-5-with-body-boundary" },
  render: () => <ScaleBodyX05UnControlled />,
};

export const X1_5WithBodyBoundary: Story = {
  name: "x1.5 with body boundary",
  parameters: { __id: "scale--x1-5-with-body-boundary" },
  render: () => <ScaleBodyX15UnControlled />,
};

export const WithWindowBoundary: Story = { name: "with window boundary", render: () => <ScaleWindowUnControlled /> };

export const WithSelectorBoundaryUncontrolled: Story = {
  name: "with selector boundary uncontrolled",
  render: () => <ScaleSelectorUnControlled />,
};

export const WithSelectorBoundaryControlled: Story = {
  name: "with selector boundary controlled",
  render: () => <ScaleSelectorControlled />,
};

export const WithSelectorBoundary: Story = {
  name: "with selector boundary",
  render: () => <ScaleSelectorUnControlled />,
};
