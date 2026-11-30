/**
 * Whether the 3D mirror of the camera check may start by itself. The camera and the pose model already use the phone hard, so the mirror starts alone only on a device that can
 * clearly spare it (real graphics chip, 4 GB or more, 6 cores or more, no data saver, effects not in "lite" mode). Every other device keeps the check as it was and offers a
 * "3D mirror" button instead. A mirror that makes the pictures-a-second fall is switched off for the rest of the visit (see MIRROR_OFF_KEY).
 */
export const MIRROR_OFF_KEY = "pna-fc-mirror-off";

export function mirrorAutoOk(): boolean {
  try {
    if (typeof window === "undefined") return false;
    if (/[?&]3d=on\b/.test(location.search)) return true; // a test/debug switch
    if (window.sessionStorage.getItem(MIRROR_OFF_KEY) === "1") return false;
    if (document.documentElement.getAttribute("data-fx") === "lite") return false;
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
    if (nav.connection?.saveData || /(^|-)2g$|^3g$/.test(nav.connection?.effectiveType ?? "")) return false;
    if ((nav.deviceMemory ?? 8) < 4 || (nav.hardwareConcurrency ?? 8) < 6) return false;
    const gl = (document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    return !/swiftshader|llvmpipe|software|basic render|softpipe/i.test(name);
  } catch {
    return false;
  }
}

export function rememberMirrorOff() {
  try { window.sessionStorage.setItem(MIRROR_OFF_KEY, "1"); } catch { /* storage blocked */ }
}
