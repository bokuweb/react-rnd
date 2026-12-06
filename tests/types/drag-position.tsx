import * as React from "react";
import { Rnd } from "../..";

export const withDragPositionOffset = <Rnd dragPositionOffset={{ x: "50%", y: 12 }} />;

export function setDraggablePosition(rnd: Rnd) {
  rnd.draggable.setState({ x: 10, y: 20 });
  return { x: rnd.draggable.state.x, y: rnd.draggable.state.y };
}
