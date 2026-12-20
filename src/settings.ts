// Player options from the inventory's Options page, kept in this browser.

export type CameraMode = "fixed" | "mouse";

export interface Settings {
  /** fixed: the camera always looks north. mouse: hold the right mouse button and drag to turn it. */
  camera: CameraMode;
}

const KEY = "pixel-game-settings-v1";

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return { camera: saved.camera === "mouse" ? "mouse" : "fixed" };
  } catch {
    return { camera: "fixed" };
  }
}

export const settings: Settings = load();

export function setCameraMode(mode: CameraMode) {
  settings.camera = mode;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private browsing can block storage; the option still works until reload.
  }
}
