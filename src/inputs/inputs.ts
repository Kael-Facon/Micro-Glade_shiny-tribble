// Input holds a snapshot of the input state
export default interface Input {
  // Digital input (e.g keyboard state)
  readonly digital: {
    readonly forward: boolean;
    readonly backward: boolean;
    readonly left: boolean;
    readonly right: boolean;
    readonly up: boolean;
    readonly down: boolean;
    readonly addCube: boolean;
    readonly incCurvature: boolean;
    readonly decCurvature: boolean;
    readonly changeDisplay: boolean;
    readonly toggleWallPreview: boolean;
  };
  // Analog input (e.g mouse, touchscreen)
  readonly analog: {
    readonly x: number;
    readonly y: number;
    readonly cx: number;
    readonly cy: number;
    readonly clicked: boolean;
    readonly zoom: number;
    readonly touching: boolean;
  };
}

// InputHandler is a function that when called, returns the current Input state.
export type InputHandler = () => Input;

// What createInputHandler returns: the reader + a way to detach every listener.
export interface InputController {
  read: InputHandler;
  dispose: () => void;
}

type DigitalKey = keyof Input["digital"];

// Single source of truth for key bindings (replaces the long switch)
const KEY_MAP: Record<string, DigitalKey> = {
  KeyW: "forward",
  KeyS: "backward",
  KeyA: "left",
  KeyD: "right",
  Space: "up",
  ShiftLeft: "down",
  ControlLeft: "down",
  KeyC: "addCube",
  KeyF: "incCurvature",
  KeyG: "decCurvature",
  KeyR: "changeDisplay",
  KeyP: "toggleWallPreview",
};

// createInputHandler attaches event handlers to the window and canvas.
// Call `dispose()` to remove all of them.
export function createInputHandler(
  window: Window,
  canvas: HTMLCanvasElement,
): InputController {
  const digital: Record<DigitalKey, boolean> = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
    addCube: false,
    incCurvature: false,
    decCurvature: false,
    changeDisplay: false,
    toggleWallPreview: false,
  };
  const analog = {
    x: 0,
    y: 0,
    cx: 0,
    cy: 0,
    clicked: false,
    zoom: 0,
  };
  let mouseDown = false;
  let pointerMoved = false; // Track if the pointer has moved since the last down event
  let downX = 0; // Store the x-coordinate of the pointer down event
  let downY = 0; // Store the y-coordinate of the pointer down event
  let clickPending = false; // Flag to indicate if a click is pending
  const clickThreshold = 9; // 3x3 Define a threshold for detecting clicks (in pixels)

  // Handlers are named constants so removeEventListener can find them.
  const setDigital = (e: KeyboardEvent, value: boolean) => {
    const key = KEY_MAP[e.code];

    if (key === "toggleWallPreview") {
      if (value && !e.repeat) digital[key] = true;
    } else {
      digital[key] = value;
    }

    e.preventDefault();
  };

  const onKeyDown = (e: KeyboardEvent) => setDigital(e, true);
  const onKeyUp = (e: KeyboardEvent) => setDigital(e, false);
  const updatePointerPosition = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();

    // Coordinates relative to the canvas, in CSS pixels (not device pixels)
    analog.cx = e.clientX - rect.left;
    analog.cy = e.clientY - rect.top;
  };

  const onPointerDown = (e: PointerEvent) => {
    mouseDown = true;
    pointerMoved = false; // Reset the pointer moved flag

    updatePointerPosition(e); // Update the pointer position on down event

    // Store the xy-coordinate of the pointer down event
    downX = analog.cx;
    downY = analog.cy;

    canvas.setPointerCapture(e.pointerId); // Capture the pointer to receive move events outside the canvas
  };

  const onPointerUp = (e: PointerEvent) => {
    updatePointerPosition(e); // Update the pointer position on up event

    if (mouseDown && !pointerMoved) {
      clickPending = true; // Set the click pending flag if the pointer was down and didn't move
    }

    mouseDown = false;
    canvas.releasePointerCapture(e.pointerId); // Release the pointer capture
  };

  const onPointerMove = (e: PointerEvent) => {
    updatePointerPosition(e); // Update the pointer position

    if (mouseDown) {
      const deltaX = analog.cx - downX;
      const deltaY = analog.cy - downY;

      if (deltaX * deltaX + deltaY * deltaY > clickThreshold) {
        pointerMoved = true; // Set the pointer moved flag if the pointer has moved
      }

      analog.x += e.movementX;
      analog.y += e.movementY;
    }
  };

  const onWheel = (e: WheelEvent) => {
    mouseDown = (e.buttons & 1) !== 0;
    if (mouseDown) {
      // The scroll value varies substantially between user agents / browsers.
      // Just use the sign.
      analog.zoom += Math.sign(e.deltaY);
      e.preventDefault();
      e.stopPropagation();
    }
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  canvas.style.touchAction = "pinch-zoom";
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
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
        clicked: clickPending,
        zoom: analog.zoom,
        touching: mouseDown,
      },
    };
    // Clear the analog values, as these accumulate.
    analog.x = 0;
    analog.y = 0;
    analog.zoom = 0;

    // Clear the click pending flag after reading it, so that the next read will not report a click unless another click occurs.
    clickPending = false;

    // Clear one-shot digital values (safe now: `out` holds its own copy)
    digital.changeDisplay = false;
    digital.toggleWallPreview = false;
    return out;
  };

  const dispose = () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("wheel", onWheel);
  };

  return { read, dispose };
}
