import { Emitter } from "./Emitter";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type InputMode = "building" | "visiting";

type PointerGesture = "build" | "orbit" | "pan";

// Discrete things the user can trigger
export type Action =
  | "switchViewMode"
  | "addCube"
  | "incCurvature"
  | "decCurvature"
  | "changeDisplay"
  | "toggleWallPreview"
  | "changeToneMap"
  | "toggleDayCycle";

export interface InputEventMap {
  action: { action: Action; repeat: boolean };
  /** Press + release without moving. Canvas-relative CSS pixels. */
  click: { x: number; y: number };
  /** Pointer moved past the click threshold while pressed. */
  dragStart: { x: number; y: number };
  /** dx/dy: movement since the previous drag event. */
  drag: { x: number; y: number; dx: number; dy: number };
  dragEnd: { x: number; y: number };
}

/** Snapshot of the continuous input state (polled once per frame). */
export default interface Input {
  readonly digital: {
    readonly forward: boolean;
    readonly backward: boolean;
    readonly left: boolean;
    readonly right: boolean;
    readonly up: boolean;
    readonly down: boolean;
  };
  readonly analog: {
    readonly x: number;
    readonly y: number;
    readonly cx: number;
    readonly cy: number;
    readonly zoom: number;
    readonly panning: boolean;
    readonly orbiting: boolean;
    readonly canvasHeight: number;
  };
}

export type InputHandler = () => Input;

export interface InputController {
  read: InputHandler;
  events: Emitter<InputEventMap>;
  setMode: (mode: InputMode) => void;
  dispose: () => void;
}

// ---------------------------------------------------------------------------
// Key bindings
// ---------------------------------------------------------------------------

type MoveKey = keyof Input["digital"];

const MOVE_MAP: Partial<Record<string, MoveKey>> = {
  KeyW: "forward",
  KeyS: "backward",
  KeyA: "left",
  KeyD: "right",
  Space: "up",
  ShiftLeft: "down",
  ControlLeft: "down",
};

const ACTION_MAP: Partial<Record<string, Action>> = {
  KeyV: "switchViewMode",
  KeyC: "addCube",
  KeyF: "incCurvature",
  KeyG: "decCurvature",
  KeyR: "changeDisplay",
  KeyP: "toggleWallPreview",
  KeyT: "changeToneMap",
  KeyN: "toggleDayCycle",
};

// Actions that make sense while the key is held (OS key repeat)
const REPEATABLE: ReadonlySet<Action> = new Set([
  "addCube",
  "incCurvature",
  "decCurvature",
]);

// Squared distance (px²) the pointer must travel to count as a drag (3 px)
const DRAG_THRESHOLD_SQ = 9;

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

// createInputHandler attaches event handlers to the window and canvas.
// Call `dispose()` to remove all of them.
export function createInputHandler(
  window: Window,
  canvas: HTMLCanvasElement,
): InputController {
  const events = new Emitter<InputEventMap>();

  const digital: Record<MoveKey, boolean> = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
  };
  const analog = {
    x: 0,
    y: 0,
    cx: 0,
    cy: 0,
    zoom: 0,
    panning: false,
    orbiting: false,
    canvasHeight: 1,
  };

  let activeButton: number | null = null;
  let dragging = false;
  let downX = 0;
  let downY = 0;

  let inputMode: InputMode = "building";
  let activeGesture: PointerGesture | null = null;

  const resolveGesture = (
    button: number,
    shiftKey: boolean,
  ): PointerGesture | null => {
    if (inputMode === "building") {
      switch (button) {
        case 0:
          return "build";
        case 1:
          return "pan";
        case 2:
          return shiftKey ? "pan" : "orbit";
        default:
          return null;
      }
    }

    if (inputMode === "visiting") {
      switch (button) {
        case 0:
          return shiftKey ? "orbit" : "pan";
        case 1:
          return "pan";
        case 2:
          return shiftKey ? "pan" : "orbit";
        default:
          return null;
      }
    }

    // Visiting mode: left drag orbits, Shift + left drag pans.
    if (button === 0) {
      return shiftKey ? "pan" : "orbit";
    }

    return null;
  };

  // --- Keyboard -----------------------------------------------------------

  const onKeyDown = (e: KeyboardEvent) => {
    const move = MOVE_MAP[e.code];
    const action = ACTION_MAP[e.code];
    if (!move && !action) return; // don't swallow F5, F12, Ctrl+R...

    e.preventDefault();
    if (move) digital[move] = true;
    if (action && (!e.repeat || REPEATABLE.has(action))) {
      events.emit("action", { action, repeat: e.repeat });
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    const move = MOVE_MAP[e.code];
    if (!move) return;
    e.preventDefault();
    digital[move] = false;
  };

  // Releasing a key while the window is unfocused would never reach us
  const onBlur = () => {
    for (const k of Object.keys(digital) as MoveKey[]) digital[k] = false;
    activeButton = null;
    activeGesture = null;
    dragging = false;
    analog.panning = false;
    analog.orbiting = false;
  };

  // --- Pointer ------------------------------------------------------------

  const updatePointerPosition = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    // Coordinates relative to the canvas, in CSS pixels (not device pixels)
    analog.cx = e.clientX - rect.left;
    analog.cy = e.clientY - rect.top;
  };

  const onPointerDown = (e: PointerEvent) => {
    // Left = build/select, middle = pan, right = orbit.
    if (activeButton !== null) return;

    const gesture = resolveGesture(e.button, e.shiftKey);
    if (!gesture) return;

    activeButton = e.button;
    activeGesture = gesture;
    dragging = false;

    updatePointerPosition(e);
    downX = analog.cx;
    downY = analog.cy;

    // Gesture flags are set when movement occurs and consumed by read(), so a
    // very quick drag/release between animation frames is not lost.
    canvas.setPointerCapture(e.pointerId);
    if (gesture !== "build") e.preventDefault();
  };

  const onPointerMove = (e: PointerEvent) => {
    updatePointerPosition(e);
    if (activeButton === null) return;

    let justStartedDragging = false;
    if (!dragging) {
      const dx = analog.cx - downX;
      const dy = analog.cy - downY;
      if (dx * dx + dy * dy <= DRAG_THRESHOLD_SQ) return;
      dragging = true;
      justStartedDragging = true;
      events.emit("dragStart", { x: downX, y: downY });
    }

    // Accumulate deltas only for camera gestures. Include the small movement
    // that crossed the drag threshold so it is not discarded.
    if (activeGesture === "orbit" || activeGesture === "pan") {
      analog.x += justStartedDragging ? analog.cx - downX : e.movementX;
      analog.y += justStartedDragging ? analog.cy - downY : e.movementY;

      analog.orbiting ||= activeGesture === "orbit";
      analog.panning ||= activeGesture === "pan";
    }

    events.emit("drag", {
      x: analog.cx,
      y: analog.cy,
      dx: e.movementX,
      dy: e.movementY,
    });
  };

  const endPointer = (e: PointerEvent, cancelled: boolean) => {
    updatePointerPosition(e);
    if (activeButton === null) return;

    if (dragging) {
      events.emit("dragEnd", { x: analog.cx, y: analog.cy });
    } else if (!cancelled && activeGesture === "build") {
      // Only a left-button press/release creates a world click.
      events.emit("click", { x: analog.cx, y: analog.cy });
    }

    activeButton = null;
    activeGesture = null;
    dragging = false;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  };

  const onPointerUp = (e: PointerEvent) => endPointer(e, false);
  const onPointerCancel = (e: PointerEvent) => endPointer(e, true);

  const onWheel = (e: WheelEvent) => {
    // Normalize line/page wheel events to approximately CSS-pixel units.
    const multiplier =
      e.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? 16
        : e.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? canvas.clientHeight
          : 1;
    analog.zoom += (e.deltaY * multiplier) / 100;
    e.preventDefault();
  };

  const onContextMenu = (e: MouseEvent) => e.preventDefault();

  // --- Wiring -------------------------------------------------------------

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("contextmenu", onContextMenu);

  const read: InputHandler = () => {
    const out: Input = {
      // Copy: callers get a real snapshot, not a live reference
      digital: { ...digital },
      analog: {
        x: analog.x,
        y: analog.y,
        cx: analog.cx,
        cy: analog.cy,
        zoom: analog.zoom,
        panning: analog.panning,
        orbiting: analog.orbiting,
        canvasHeight: canvas.clientHeight,
      },
    };
    // These accumulate between frames, so clear them once read.
    analog.x = 0;
    analog.y = 0;
    analog.zoom = 0;
    analog.panning = false;
    analog.orbiting = false;
    return out;
  };

  const setMode = (mode: InputMode) => {
    inputMode = mode;

    // Cancel any active gesture when changing modes.
    activeButton = null;
    activeGesture = null;
    dragging = false;

    analog.x = 0;
    analog.y = 0;
    analog.orbiting = false;
    analog.panning = false;
  };

  const dispose = () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerCancel);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("wheel", onWheel);
    canvas.removeEventListener("contextmenu", onContextMenu);
    events.clear();
  };

  return { read, events, setMode, dispose };
}
