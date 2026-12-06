# Changelog

## v10.5.6

### Fixes

- Require an unmodified left-button press to start a mouse drag by default. Set `allowAnyClick` to allow modified presses and other mouse buttons (#872, #1012).
- Avoid a React warning when `onDragStop` synchronously unmounts the component (#216, #1012).
- Keep the center of small elements draggable while preserving edge and corner resizing with the default handles (#974, #1012).

## v10.5.5

### Fixes

- Keep default resize handles from expanding the scrollable area when a tile reaches its parent's drag bounds (#706, #1008).
- Prevent mouse presses on classic scrollbars from starting a drag (#872, #1011).

### Documentation and tests

- Clarify release-event deltas in `onDragStop`, explicit resize direction maps, and how to style content during resize (#978, #1009).
- Add property-based browser tests for bounded dragging and resizing across scales and uneven borders (#1010).

## v10.5.4

### Fixes

- Keep the parent in place when a nested Rnd stops propagation of a touch drag, including when the finger lifts (#981).
- Correct drag and resize bounds in scaled, bordered, and scrolled containers and in iframe portals.
- Preserve the initial position when Rnd mounts hidden, the fixed axis during resize, and the controlled position when a resize is discarded.
- Keep snapping on the enabled axis when the other grid step is zero. Honor canceled resize starts and deliver `onMouseUp` from the resizable element.

### Package

- Remove the `react-draggable` npm dependency and update `re-resizable` to 6.11.3.
- Declare the tested minimum of React and React DOM 16.14.
- Ship Flow declarations for both entry points and allow default positions without dimensions in TypeScript.

## v10.5.3

- Upgrade `react-draggable` to `4.5.0`
- prevent default behavior in drag and resize events #973

## v10.5.2

- Upgrade `re-resizable` to `6.11.2`

## v10.5.1

- Upgrade `re-resizable` to `6.11.0`
- Add missing position offset prop

## v10.4.14

- Upgrade `re-resizable` to `6.10.3`

## v10.4.13

- Upgrade `re-resizable` to `6.10.0`

## v10.4.12

- Fixes $945, When using vite and resizing from other than right and bottom - the element is shaking weirdly.

- Upgrade `re-resizable` to `6.9.17`
- Fixes #942, define callback refs inline to work with latest versions of Next.js / React.

## v10.4.10

- Upgrade `re-resizable` to `6.9.14`

## v10.4.7

- Fixed a bug, `maxHeight` does not work with `%` #914

## v10.4.6

- Upgrade `re-resizable` to `6.9.11`
- Upgrade `react-draggable` to `4.4.6`
- Fixed a bug, wrong position in `onDrag` #910

## v10.4.1

- Support Element for bounds.

## v10.3.7

- Upgrade `re-resizable` to `6.9.6`
- Add peer deps.


## v10.3.6

- Upgrade `re-resizable` to `6.9.2`
- Upgrade `react-draggable` to v4.4.4

## v10.3.5

- Upgrade `re-resizable` to `6.9.1`

## v10.3.4

- Fixed a bound check with locked aspect ratio (fully fixes #209)

## v10.3.1, v10.3.2

- Fixed a bug, top and left resize issue, caused by "position" #792

## v10.3.0

- Fixed a callback position when dragAxis specified

## v10.2.5

- Fixed a glitch when dragAxis is enabled and component is being resized #780

## v10.2.3

- Fixed a bug, if set minWidth or minHeight with `px`, reize dowes not work. #739

## v10.2.0

- Upgrade `react-draggable` to v4.4.3
- Add `allowAnyClick` props.
- Add `nodeRef` props.

## v10.1.10

- Downgrade `react-draggable` to v4.2.0 #690

## v10.1.9

- Update `react-draggable` to v4.3.1

## v10.1.8

- Update `re-resizable` to v6.3.2

## v10.1.7

- A minor fix for a bug with forwarding of cancelling indication of an onDrag event. (#667)

## v10.1.6

- Fixes #641 without causing other issues with typing.

## v10.1.5

- Fixed a bug, react-draggable not bundling with rollup #641

## v10.1.4

- Fixed a bug, box moves when resized  #622

## v10.1.3

- Fixed a bug, position is wrong when onResize #618

## v10.1.2

- Upgrade re-resizable to 6.1.1
- Upgrade react-draggable to 4.1.0

## v10.1.1

- Upgrade re-resizable to 6.1.0

## v10.1.0

- Implement resizeHandleComponent #591
- Update dependency react-draggable to v4

## v10.0.0

- Fix: Fix #526
- Feat: Add `onMouseUp` callback.
- Feat: Use `React.pureComponent`

## v9.2.0

- Chore: Use `re-resizablev5`

## v9.1.2

- Fix: Fixes memory leak #499

## v9.1.1

- Fix: Add `scale` props to index.js.flow.

## v9.1.0

- Feat: Add `scale` props. #482
- Feat: Upgrade deps.

## v9.0.4

- Fix: cursor style #469

## v9.0.3

- update dependency re-resizable to v4.9.3 #444

## v9.0.2

- fix: resizeHandleWrapperClass warning shown in console #428

## v9.0.1

- fix: Allow additional props in typescript.

## v9.0.0

- fix: change `default export` to `export` #405

## v8.0.2

- fix: fixed a bug, `bounds` is ignored when lock aspect ratio set.
- feat: add `body` to bounds props.

## v8.0.1

- fix: [#221] fixed a bug, maxwidth / height not applied.

## v8.0.0

- fix: fixed some position and resizing bug.
- fix: [#209] bounds `window`. you can check [here](http://bokuweb.github.io/react-rnd/stories/?selectedKind=bounds&selectedStory=window%20controlled&full=0&addons=1&stories=1&panelRight=0&addonPanel=storybook%2Factions%2Factions-panel).
- fix: [#317] add onMouseDown. i.e) `<Rnd onMouseDown={...} />`
- [BREAKING] fix: [#335] add . to `dragHandleClassName` automatically, Please pass string (i.e `handle`.
- [BREAKING] fix: remove `extendsProps`. Please add extends props directly. i.e) `<Rnd data-foo="42" />`
- [BREAKING] fix: remove `z` props. Please add `zIndex` via `style` props. i.e) `<Rnd style={{ zIndex: 9 }} />`

## v8.0.0-beta.2

- fix: Upgrade `re-resizable` to fix percentage size and bare behavior.

## v8.0.0-beta.1

- fix: Fixed a bug, controlled position does not work correctly.
- feat: Use `typescript` instead of `flowype`.

## v8.0.0-beta.0

- fix: Remove dummy `<div />`, `isMounted` state and `setParentPosition()`.

## v7.4.3

- fix: Add `props,children` to dummy `<div>` to render children in first.

## v7.4.2 (unpublished)

fix: `isMounted` and `(!this.state.isMounted) return <div />` line #356

## v7.4.1

- fix: Fixed Array.from error in IE11

## v7.4.0

- fix: add `enableUserSelectHack?: boolean;`.

## v7.3.1

- chore(deps): upgrade deps
- chore(deps): upgrade lint and remove unused state
- chore(deps): install prettier

## v7.3.0

- chore(deps): upgrade re-resizable

## v7.2.0

- Support for cancel feature of react-draggable #206

## v7.1.5

- Fixed a issue #199 Add enableUserSelectHack props to react-draggable

## v7.1.4

- Fixed a issue #188 maxWidth and maxHeight props don't respect after resize

## v7.1.3

- Fixed a bug, `extendProps` is not passed correctly.
- Fixed a bug, `bounds` is not work correctly. (#162)

## v7.1.1 / v7.1.2

- Add internal props.

## v7.1.0

- Add `size`.
- Add `position`.

## v7.0.0

- Add `default` instead of `x`, `y`, `width`, `height`.
- Add `resizeHandleWrapperClass` and `resizeHandleWrapperStyle`.

## v6.0.1

- Remove unnecessary types.

## v6.0.0

- Use rollup.
- Support % min/max size.
- Change props, remove `default` and add `x`, `y`, `width`, `height`.
- Rename `dragHandlersXXXX` and `resizeHandlersXXXX` props to `dragHandleXXXX` and `resizeHandleXXXX`.

## v5.1.3

- Fix cursor style, set `normal` to cursor style when `dragHandlerClassName` is not empty.

## v5.1.2

- Add position `relative` when component will update.

## v5.1.1

- Add `top: 0`, `left: 0`.
- Add position `relative` when parent position equals `static`.

## v5.1.0

- Update dependencies(`react-draggable v3`, `flow-bin v0.53`, and other...)

## v5.0.9

- Fix bug new `z` props is not applied to state.

## v5.0.8

- Add `extendsProps`. #129

## v5.0.7

- Add `disableDragging` props.

## v5.0.6

- Fix flow error.

## v5.0.5

- Add index.js.flow

## v5.0.4

- Fix Issue #117.

## v5.0.3

- Fix `updateZIndex`.
- Fix `updateSize`.
- Fix left and top bounds.

## v5.0.2

- Fix argument events #100

## v5.0.1

- Fix example
- Update README

## v5.0.0

- Fix resize bounds.
- Modify API.
- Use original `react-draggable`.


## v4.2.1

- Added `updateZIndex`, method to updated component `zIndex` state.

## v4.2.0

- Pass the new position in the onResizeStop callback #60


## v4.1.0

- Pass the new position along in the resize callback #55


## v4.0.1

- Fix style props to applt zIndex chaned.

## v4.0.0

- Rename `react-rnd`.
- Remove `canUpdatePositionByParent` property.
- Remove `canUpdateSizeByParent` property.
- Remove `initiAsResizing` property.
- Change `x`, `y`, `width` and `height` property to `initial`.
- Add `updateSize`, `updatePosition`, method to updated conponent state.
- Add `lockAspectRatio` property to lock aspect ratio when resizing.

## v3.0.0

- Add `canUpdatePositionByParent` property.

## v2.0.0

- Fix bug, resize and grid not work properly.

## v1.2.0

- Add `grid` props to snap grid. (thanks @paulyoung)
- Fix bug, moveAxis not work properly.


## v1.1.3

- Fix situations when on dragStop you wanted to revert to 0,0 position #39
- Add `canUpdateSizeByParent` props #38

## v1.1.2

- Add object.assign transform

## v1.1.0

- Add add module exports plugin for `require`

## v1.0.1

- Bug fix

## v1.0.0

- Support react v15.x
- Support left, top resizer
- Remove start props, use width, height, x, and y.

## v0.5.3

- Add handle selector
