import { Emitter } from "./Emitter";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Discrete things the user can trigger. */
export type Action =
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
    readonly touching: boolean;
  };
}

export type InputHandler = () => Input;

export interface InputController {
  read: InputHandler;
  events: Emitter<InputEventMap>;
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
  const analog = { x: 0, y: 0, cx: 0, cy: 0, zoom: 0 };

  let mouseDown = false;
  let dragging = false;
  let downX = 0;
  let downY = 0;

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
  };

  // --- Pointer ------------------------------------------------------------

  const updatePointerPosition = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    // Coordinates relative to the canvas, in CSS pixels (not device pixels)
    analog.cx = e.clientX - rect.left;
    analog.cy = e.clientY - rect.top;
  };

  const onPointerDown = (e: PointerEvent) => {
    mouseDown = true;
    dragging = false;
    updatePointerPosition(e);
    downX = analog.cx;
    downY = analog.cy;
    canvas.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent) => {
    updatePointerPosition(e);
    if (!mouseDown) return;

    if (!dragging) {
      const dx = analog.cx - downX;
      const dy = analog.cy - downY;
      if (dx * dx + dy * dy <= DRAG_THRESHOLD_SQ) return;
      dragging = true;
      events.emit("dragStart", { x: downX, y: downY });
    }

    // Raw camera-look delta, accumulated until the next read()
    analog.x += e.movementX;
    analog.y += e.movementY;

    events.emit("drag", {
      x: analog.cx,
      y: analog.cy,
      dx: e.movementX,
      dy: e.movementY,
    });
  };

  const endPointer = (e: PointerEvent, cancelled: boolean) => {
    updatePointerPosition(e);
    if (!mouseDown) return;

    if (dragging) {
      events.emit("dragEnd", { x: analog.cx, y: analog.cy });
    } else if (!cancelled) {
      events.emit("click", { x: analog.cx, y: analog.cy });
    }

    mouseDown = false;
    dragging = false;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  };

  const onPointerUp = (e: PointerEvent) => endPointer(e, false);
  const onPointerCancel = (e: PointerEvent) => endPointer(e, true);

  const onWheel = (e: WheelEvent) => {
    mouseDown = (e.buttons & 1) !== 0;
    if (mouseDown) {
      // Scroll values vary between browsers: just use the sign.
      analog.zoom += Math.sign(e.deltaY);
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // --- Wiring -------------------------------------------------------------

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  canvas.style.touchAction = "pinch-zoom";
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("wheel", onWheel, { passive: false });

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
        touching: mouseDown,
      },
    };
    // These accumulate between frames, so clear them once read.
    analog.x = 0;
    analog.y = 0;
    analog.zoom = 0;
    return out;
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
    events.clear();
  };

  return { read, events, dispose };
}
