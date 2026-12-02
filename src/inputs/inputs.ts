/*// Input holds as snapshot of input state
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

// createInputHandler returns an InputHandler by attaching event handlers to the window and canvas.
export function createInputHandler(
  window: Window,
  canvas: HTMLCanvasElement
): InputHandler {
  const digital = {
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

  const setDigital = (e: KeyboardEvent, value: boolean) => {
    switch (e.code) {
      case 'KeyW':
        digital.forward = value;
        e.preventDefault();
        e.stopPropagation();
        break;
      case 'KeyS':
        digital.backward = value;
        e.preventDefault();
        e.stopPropagation();
        break;
      case 'KeyA':
        digital.left = value;
        e.preventDefault();
        e.stopPropagation();
        break;
      case 'KeyD':
        digital.right = value;
        e.preventDefault();
        e.stopPropagation();
        break;
      case 'Space':
        digital.up = value;
        e.preventDefault();
        e.stopPropagation();
        break;
      case 'KeyC':
        digital.addCube = value;
        e.preventDefault();
        e.stopPropagation();
        break;
      case 'KeyF':
        digital.incCurvature = value;
        e.preventDefault();
        e.stopPropagation();
        break;
      case 'KeyG':
        digital.decCurvature = value;
        e.preventDefault();
        e.stopPropagation();
        break;
      case 'KeyR':
        digital.changeDisplay = value;
        e.preventDefault();
        e.stopPropagation();
        break;
      case 'ShiftLeft':
      case 'ControlLeft':
        digital.down = value;
        e.preventDefault();
        e.stopPropagation();
        break;
    }
  };

  window.addEventListener('keydown', (e) => setDigital(e, true));
  window.addEventListener('keyup', (e) => setDigital(e, false));

  canvas.style.touchAction = 'pinch-zoom';

  canvas.addEventListener('pointerdown', () => {
    mouseDown = true;
    analog.clicked = true;
  });
  canvas.addEventListener('pointerup', () => {
    mouseDown = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    mouseDown = e.pointerType == 'mouse' ? (e.buttons & 1) !== 0 : true;
    analog.cx = e.x;
    analog.cy = e.y;

    if (mouseDown) {
      analog.x += e.movementX;
      analog.y += e.movementY;
    }

    analog.clicked = false;
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      mouseDown = (e.buttons & 1) !== 0;
      if (mouseDown) {
        // The scroll value varies substantially between user agents / browsers.
        // Just use the sign.
        analog.zoom += Math.sign(e.deltaY);
        e.preventDefault();
        e.stopPropagation();
      }
    },
    { passive: false }
  );

  return () => {
    const out = {
      digital,
      analog: {
        x: analog.x,
        y: analog.y,
        cx: analog.cx,
        cy: analog.cy,
        clicked: analog.clicked,
        zoom: analog.zoom,
        touching: mouseDown,
      },
    };
    // Clear the analog values, as these accumulate.
    analog.x = 0;
    analog.y = 0;
    analog.zoom = 0;

    // Clear Digital value that needs to
    return out;
  };
}
*/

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

  // Handlers are named constants so removeEventListener can find them.
  const setDigital = (e: KeyboardEvent, value: boolean) => {
    const key = KEY_MAP[e.code];
    if (!key) return;
    digital[key] = value;
    e.preventDefault();
  };
  const onKeyDown = (e: KeyboardEvent) => setDigital(e, true);
  const onKeyUp = (e: KeyboardEvent) => setDigital(e, false);

  const onPointerDown = () => {
    mouseDown = true;
    analog.clicked = true;
  };
  const onPointerUp = () => {
    mouseDown = false;
  };
  const onPointerMove = (e: PointerEvent) => {
    mouseDown = e.pointerType == "mouse" ? (e.buttons & 1) !== 0 : true;
    analog.cx = e.x;
    analog.cy = e.y;

    if (mouseDown) {
      analog.x += e.movementX;
      analog.y += e.movementY;
    }

    analog.clicked = false;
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
        clicked: analog.clicked,
        zoom: analog.zoom,
        touching: mouseDown,
      },
    };
    // Clear the analog values, as these accumulate.
    analog.x = 0;
    analog.y = 0;
    analog.zoom = 0;

    // Clear one-shot digital values (safe now: `out` holds its own copy)
    digital.changeDisplay = false;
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
