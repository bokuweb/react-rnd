import * as React from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Rnd } from "../lib/index.js";
import type { Props } from "../src";

const initialPosition = { x: 30, y: 40 };
const initialSize = { width: 100, height: 80 };

export type FixtureOptions = Pick<
  Props,
  | "allowAnyClick"
  | "cancel"
  | "disableDragging"
  | "dragAxis"
  | "dragGrid"
  | "dragHandleClassName"
  | "dragPositionOffset"
  | "enableResizing"
  | "enableUserSelectHack"
  | "maxHeight"
  | "maxWidth"
  | "minWidth"
  | "resizeGrid"
  | "scale"
> & {
  bounds?: string;
  frameBoundsElement?: boolean;
  initialHeight?: string;
  useDefaultResizeHandles?: boolean;
  nestedDrag?: boolean;
  stopNestedDragFromMove?: number;
  controlled?: boolean;
  preventDrag?: boolean;
  preventDragCommit?: boolean;
  vetoDragStop?: boolean;
  preventResize?: boolean;
  preventRightResize?: boolean;
  preventResizeCommit?: boolean;
  recordDragStopDelta?: boolean;
  recordMouseUp?: boolean;
  scrollbarDirection?: "ltr" | "rtl";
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
    mountRnd(options: FixtureOptions, frame?: HTMLIFrameElement): void;
    unmountRnd(): void;
    rndEvents: FixtureEvent[];
    nestedDragMoveCount: number;
    rnd: Rnd | null;
  }
}

function Fixture({
  controlled,
  frameBoundsElement,
  frameDocument,
  initialHeight,
  useDefaultResizeHandles,
  nestedDrag,
  stopNestedDragFromMove,
  preventDrag,
  preventDragCommit,
  vetoDragStop,
  preventResize,
  preventResizeCommit,
  preventRightResize,
  recordDragStopDelta,
  recordMouseUp,
  scrollbarDirection,
  ...options
}: FixtureOptions & { frameDocument?: Document }) {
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
        bounds={frameBoundsElement ? frameDocument?.body : options.bounds}
        ref={(rnd) => {
          window.rnd = rnd;
        }}
        data-testid="rnd"
        default={{ ...initialPosition, ...initialSize, height: initialHeight ?? initialSize.height }}
        position={controlled ? position : undefined}
        size={controlled ? size : undefined}
        resizeHandleStyles={frameDocument ? { right: { right: 0 } } : undefined}
        resizeHandleClasses={
          useDefaultResizeHandles
            ? undefined
            : { bottom: "resize-bottom", left: "resize-left", right: "resize-right", top: "resize-top" }
        }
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
        onDragStop={(_event, { x, y, deltaX, deltaY }) => {
          window.rndEvents.push({ name: "dragStop", x, y, ...(recordDragStopDelta ? { deltaX, deltaY } : {}) });
          if (vetoDragStop) return false;
          if (controlled && !preventDragCommit) setPosition({ x, y });
        }}
        onResizeStart={(event, direction) => {
          window.rndEvents.push({ name: "resizeStart", direction });
          if (preventResize || (preventRightResize && "button" in event && event.button === 2)) return false;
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
        {scrollbarDirection ? (
          <div
            data-testid="scroller"
            style={{
              border: "3px solid",
              direction: scrollbarDirection,
              height: 46,
              overflow: "scroll",
              scrollbarGutter: "stable",
              width: 82,
            }}
          >
            <div style={{ height: 200, width: 200 }}>Scrollable content</div>
          </div>
        ) : (
          <button className="cancel" type="button">
            Button
          </button>
        )}
        {nestedDrag && (
          <Rnd
            className="nested-tile"
            data-testid="nested-rnd"
            default={{ x: 20, y: 32, width: 70, height: 42 }}
            enableResizing={false}
            onDragStart={() => {
              window.nestedDragMoveCount = 0;
            }}
            onDrag={(event) => {
              window.nestedDragMoveCount++;
              if (
                stopNestedDragFromMove !== undefined &&
                window.nestedDragMoveCount >= stopNestedDragFromMove &&
                "stopImmediatePropagation" in event
              ) {
                event.stopImmediatePropagation();
              }
            }}
          >
            Nested tile
          </Rnd>
        )}
      </Rnd>
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
window.rndEvents = [];
window.unmountRnd = () => flushSync(() => root.render(null));
window.mountRnd = (options, frame) => {
  const frameDocument = frame?.contentDocument;
  const fixture = <Fixture {...options} frameDocument={frameDocument ?? undefined} />;
  flushSync(() => root.render(frameDocument ? createPortal(fixture, frameDocument.body) : fixture));
};
