import { describe, expect, it } from "vitest";
import { camera, foldTransforms, type Vec3 } from "./net";
import { facePage, fromCamera, pagePose, quatFromYawPitch, quatSlerp, SCREEN_RIGHT, SCREEN_UP, toCamera, toScreen, turnOnScreen } from "./orbit";
import { TEMPLATES } from "./templates";

const close = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));
const cube = TEMPLATES.find((t) => t.slug === "cube")!;

/** The world point that sits straight in front of the viewer for an orientation. */
const front = (q: ReturnType<typeof quatFromYawPitch>): Vec3 => {
  const m = toCamera(q);
  return [m[8], m[9], m[10]];
};

describe("orbit", () => {
  it("gives back the turntable camera it was made from", () => {
    close(toCamera(quatFromYawPitch(-32, 24)), camera(-32, 24));
    close(toCamera(fromCamera(camera(70, -10))), camera(70, -10));
  });

  it("turns about the screen's up axis, bringing the front round to the right", () => {
    const q = quatFromYawPitch(-32, 24);
    const p = front(q);
    close(toScreen(turnOnScreen(q, SCREEN_UP, 90), p), [1, 0, 0]);
  });

  it("turns about the screen's right axis, bringing the front down", () => {
    const q = quatFromYawPitch(-32, 24);
    const p = front(q);
    close(toScreen(turnOnScreen(q, SCREEN_RIGHT, 90), p), [0, -1, 0]);
  });

  it("glides the short way between two orientations", () => {
    const a = quatFromYawPitch(0, 0);
    const b = quatFromYawPitch(90, 0);
    close(toCamera(quatSlerp(a, b, 0.5)), camera(45, 0));
  });

  it("shows every page of the cube straight on and the right way up, folded or half open", () => {
    for (const progress of [1, 0.5]) {
      const transforms = foldTransforms(cube, progress);
      for (const face of cube.faces) {
        const { normal, up } = pagePose(face, transforms.get(face.id)!);
        const q = facePage(normal, up);
        close(toScreen(q, normal), [0, 0, 1]);
        const u = toScreen(q, up);
        expect(u[0]).toBeCloseTo(0, 6);
        expect(u[1]).toBeGreaterThan(0.99);
      }
    }
  });
});
