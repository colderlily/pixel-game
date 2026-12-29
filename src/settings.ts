// Player options from the inventory's Options page, kept in this browser.

export type CameraMode = "fixed" | "mouse";

/** How far and how high the camera sits outdoors (V switches between them). */
export type CameraView = "classic" | "close" | "high" | "wide";
export const CAMERA_VIEWS: CameraView[] = ["classic", "close", "high", "wide"];
export const CAMERA_VIEW_NAMES: Record<CameraView, string> = {
  classic: "🎥 Classic view",
  close: "🎬 Close-up view",
  high: "🦅 Bird's-eye view",
  wide: "🏝 Wide view",
};

export interface Settings {
  /** fixed: the camera always looks north. mouse: hold the right mouse button and drag to turn it. */
  camera: CameraMode;
  view: CameraView;
}

const KEY = "pixel-game-settings-v1";

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return {
      camera: saved.camera === "mouse" ? "mouse" : "fixed",
      view: CAMERA_VIEWS.includes(saved.view as CameraView) ? (saved.view as CameraView) : "classic",
    };
  } catch {
    return { camera: "fixed", view: "classic" };
  }
}

export const settings: Settings = load();

function store() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private browsing can block storage; the option still works until reload.
  }
}

export function setCameraMode(mode: CameraMode) {
  settings.camera = mode;
  store();
}

/** Switch to the next camera view and return it. */
export function nextCameraView(): CameraView {
  settings.view = CAMERA_VIEWS[(CAMERA_VIEWS.indexOf(settings.view) + 1) % CAMERA_VIEWS.length];
  store();
  return settings.view;
}
