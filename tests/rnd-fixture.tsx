import * as React from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Rnd } from "../lib/index.js";
import type { Props } from "../src";

const initialPosition = { x: 30, y: 40 };
const initialSize = { width: 100, height: 80 };

export type FixtureOptions = Pick<
  Props,
  | "cancel"
  | "disableDragging"
  | "dragAxis"
  | "dragGrid"
  | "dragHandleClassName"
  | "enableResizing"
  | "maxWidth"
  | "minWidth"
  | "resizeGrid"
  | "scale"
> & {
  bounds?: string;
  controlled?: boolean;
  preventDrag?: boolean;
  preventResize?: boolean;
  preventResizeCommit?: boolean;
  recordMouseUp?: boolean;
};

export type FixtureEvent = {
  name: string;
  x?: number;
  y?: number;
  deltaX?: number;
  deltaY?: number;
  direction?: string;
  width?: number;
  height?: number;
  button?: number;
};

declare global {
  interface Window {
    mountRnd(options: FixtureOptions): void;
    rndEvents: FixtureEvent[];
    rnd: Rnd | null;
  }
}

function Fixture({
  controlled,
  preventDrag,
  preventResize,
  preventResizeCommit,
  recordMouseUp,
  ...options
}: FixtureOptions) {
  const [position, setPosition] = React.useState(initialPosition);
  const [size, setSize] = React.useState(initialSize);

  return (
    <div
      id="boundary"
      style={{
        position: "relative",
        width: 320,
        height: 260,
        transform: options.scale ? `scale(${options.scale})` : undefined,
        transformOrigin: "top left",
      }}
    >
      <Rnd
        {...options}
        ref={(rnd) => {
          window.rnd = rnd;
        }}
        data-testid="rnd"
        default={{ ...initialPosition, ...initialSize }}
        position={controlled ? position : undefined}
        size={controlled ? size : undefined}
        resizeHandleClasses={{ left: "resize-left", right: "resize-right", top: "resize-top" }}
        onMouseUp={
          recordMouseUp
            ? (event) => {
                window.rndEvents.push({ name: event.type, button: event.button });
              }
            : undefined
        }
        onDragStart={() => {
          window.rndEvents.push({ name: "dragStart" });
          if (preventDrag) return false;
        }}
        onDrag={(_event, { x, y, deltaX, deltaY }) => {
          window.rndEvents.push({ name: "drag", x, y, deltaX, deltaY });
        }}
        onDragStop={(_event, { x, y }) => {
          window.rndEvents.push({ name: "dragStop", x, y });
          if (controlled) setPosition({ x, y });
        }}
        onResizeStart={(_event, direction) => {
          window.rndEvents.push({ name: "resizeStart", direction });
          if (preventResize) return false;
        }}
        onResize={(_event, direction, _element, { width, height }, { x, y }) => {
          window.rndEvents.push({ name: "resize", direction, width, height, x, y });
        }}
        onResizeStop={(_event, direction, element, { width, height }, { x, y }) => {
          window.rndEvents.push({ name: "resizeStop", direction, width, height, x, y });
          if (controlled && !preventResizeCommit) {
            setPosition({ x, y });
            setSize({ width: element.offsetWidth, height: element.offsetHeight });
          }
        }}
      >
        <div className="drag-handle" style={{ height: 24 }}>
          Drag handle
        </div>
        <button className="cancel" type="button">
          Button
        </button>
      </Rnd>
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
window.rndEvents = [];
window.mountRnd = (options) => {
  flushSync(() => root.render(<Fixture {...options} />));
};
