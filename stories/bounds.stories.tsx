import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import BoundsParentUncontrolled from "./bounds/parent-uncontrolled";
import BoundsParentControlled from "./bounds/parent-controlled";
import BoundsSelectorUncontrolled from "./bounds/selector-uncontrolled";
import BoundsSelectorControlled from "./bounds/selector-controlled";
import BoundsWindowControlled from "./bounds/window-controlled";
import BoundsBodyControlled from "./bounds/body-controlled";
import BoundsElementControlled from "./bounds/element-controlled";
import BoundsElementUncontrolled from "./bounds/element-uncontrolled";

const meta = { title: "bounds" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const ParentUncontrolled: Story = { name: "parent uncontrolled", render: () => <BoundsParentUncontrolled /> };

export const ParentControlled: Story = { name: "parent controlled", render: () => <BoundsParentControlled /> };

export const SelectorUncontrolled: Story = {
  name: "selector uncontrolled",
  render: () => <BoundsSelectorUncontrolled />,
};

export const SelectorControlled: Story = { name: "selector controlled", render: () => <BoundsSelectorControlled /> };

export const WindowControlled: Story = { name: "window controlled", render: () => <BoundsWindowControlled /> };

export const BodyControlled: Story = { name: "body controlled", render: () => <BoundsBodyControlled /> };

export const ElementControlled: Story = { name: "element controlled", render: () => <BoundsElementControlled /> };

export const ElementUncontrolled: Story = { name: "element uncontrolled", render: () => <BoundsElementUncontrolled /> };
