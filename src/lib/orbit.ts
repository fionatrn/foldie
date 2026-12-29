// Turning the folded shape in 3D: its orientation as a quaternion, so it can
// be turned about the screen's own axes (a drag moves it the way the hand
// goes), glide smoothly from one orientation to another, and face a page
// straight on, the right way up.

import { apply, artFrame, camera, centroid, type Face, type Mat, type Vec3 } from "./net";

/** A rotation as a unit quaternion [w, x, y, z]. */
export type Quat = [number, number, number, number];

const DEG = Math.PI / 180;

/** Rotation by `deg` degrees about the unit `axis` (right-handed). */
export function quatAxis(axis: Vec3, deg: number): Quat {
  const h = (deg * DEG) / 2;
  const s = Math.sin(h);
  return [Math.cos(h), axis[0] * s, axis[1] * s, axis[2] * s];
}

/** a after b: first b, then a. */
export function quatMul(a: Quat, b: Quat): Quat {
  const [aw, ax, ay, az] = a;
  const [bw, bx, by, bz] = b;
  return [
    aw * bw - ax * bx - ay * by - az * bz,
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
  ];
}

const normalize = (q: Quat): Quat => {
  const l = Math.hypot(...q) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};

/** The way from a to b, `t` of the way along, the short way round. */
export function quatSlerp(a: Quat, b: Quat, t: number): Quat {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const to: Quat = dot < 0 ? [-b[0], -b[1], -b[2], -b[3]] : b;
  dot = Math.abs(dot);
  if (dot > 0.9995) return normalize(a.map((v, i) => v + (to[i] - v) * t) as Quat);
  const th = Math.acos(dot);
  const sa = Math.sin((1 - t) * th) / Math.sin(th);
  const sb = Math.sin(t * th) / Math.sin(th);
  return normalize([a[0] * sa + to[0] * sb, a[1] * sa + to[1] * sb, a[2] * sa + to[2] * sb, a[3] * sa + to[3] * sb]);
}

/** The rotation matrix of a quaternion. */
export function quatToMat([w, x, y, z]: Quat): Mat {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 0,
    2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 0,
    2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y), 0,
  ];
}

/** The quaternion of a rotation matrix. */
export function quatFromMat(m: Mat): Quat {
  const [m00, m01, m02, , m10, m11, m12, , m20, m21, m22] = m;
  const tr = m00 + m11 + m22;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    return normalize([0.25 * s, (m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s]);
  }
  if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    return normalize([(m21 - m12) / s, 0.25 * s, (m01 + m10) / s, (m02 + m20) / s]);
  }
  if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    return normalize([(m02 - m20) / s, (m01 + m10) / s, 0.25 * s, (m12 + m21) / s]);
  }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
  return normalize([(m10 - m01) / s, (m02 + m20) / s, (m12 + m21) / s, 0.25 * s]);
}

// The camera (rows: screen x, screen up, towards the viewer) is a mirror, not a
// rotation: the net's y runs down while the screen's runs up. An orientation
// stores the camera with its third row turned round (away from the viewer),
// which is a true rotation.
const flipZ = (m: Mat): Mat => [...m.slice(0, 8), -m[8], -m[9], -m[10], m[11]];

/** The camera matrix for an orientation. */
export const toCamera = (q: Quat): Mat => flipZ(quatToMat(q));

/** The orientation of a camera matrix (its turning part). */
export const fromCamera = (m: Mat): Quat => quatFromMat(flipZ(m));

/** The orientation the turntable camera gives for a yaw and pitch. */
export const quatFromYawPitch = (yaw: number, pitch: number) => fromCamera(camera(yaw, pitch));

/** Screen axes, in camera space. */
export const SCREEN_RIGHT: Vec3 = [1, 0, 0];
export const SCREEN_UP: Vec3 = [0, 1, 0];

/**
 * Turn the shape by `deg` about a screen axis, right-handed in screen space:
 * about SCREEN_UP, positive brings its front towards the right; about
 * SCREEN_RIGHT, positive brings its front downwards.
 */
export function turnOnScreen(q: Quat, axis: Vec3, deg: number): Quat {
  // In the stored (z-flipped) space every turn about x or y runs the other way.
  return normalize(quatMul(quatAxis(axis, -deg), q));
}

const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Where a page sits once folded as far as `transform` (its fold transform)
 * says: its middle, the way its printed side faces, and which way is up on it,
 * or is to be up for it to show turned `turn` degrees clockwise.
 */
export function pagePose(face: Face, transform: Mat, turn = 0) {
  const { cx, cy, rot, w, h } = artFrame(face);
  const at = face.points.length === 3 ? centroid(face.points) : ([cx, cy] as const);
  const centre = apply(transform, [at[0], at[1], 0]);
  // The printed side is +z in the net; "up" on the page is art-frame -y turned by the page's upright turn.
  const normal = unit([transform[2], transform[6], transform[10]]);
  const t = (rot - turn) * DEG;
  const upNet: Vec3 = [Math.sin(t), -Math.cos(t), 0];
  const up = unit([
    transform[0] * upNet[0] + transform[1] * upNet[1],
    transform[4] * upNet[0] + transform[5] * upNet[1],
    transform[8] * upNet[0] + transform[9] * upNet[1],
  ]);
  return { centre, normal, up, size: Math.max(w, h) };
}

/** The orientation that shows a page straight on (its printed side to the viewer), the right way up. */
export function facePage(normal: Vec3, up: Vec3): Quat {
  const z = unit(normal);
  const y = unit(cross(z, cross(up, z))); // up, made square to the normal
  const x = cross(z, y); // the camera's own handedness (see toCamera)
  return fromCamera([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0]);
}

/** The camera-space direction of a world vector: x right, y up, z towards the viewer. */
export const toScreen = (q: Quat, v: Vec3): Vec3 => {
  const m = toCamera(q);
  return [dot([m[0], m[1], m[2]], v), dot([m[4], m[5], m[6]], v), dot([m[8], m[9], m[10]], v)];
};
