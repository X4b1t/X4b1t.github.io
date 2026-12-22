import * as T from "three";
// Low-poly projection for WebViews without accelerated graphics.
export class SoftwareRenderer {
  domElement = document.createElement("canvas");
  ctx = this.domElement.getContext("2d")!;
  ratio = 1;
  setPixelRatio(r: number) {
    this.ratio = r;
  }
  setSize(w: number, h: number) {
    const c = this.domElement;
    c.width = w * this.ratio;
    c.height = h * this.ratio;
    c.style.width = w + "px";
    c.style.height = h + "px";
  }
  dispose() {
    this.domElement.width = 0;
  }
  render(scene: T.Scene, camera: T.Camera) {
    const ctx = this.ctx,
      { width: w, height: h } = this.domElement;
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    ctx.clearRect(0, 0, w, h);
    const light = new T.Vector3(-0.3, 0.9, 0.5).normalize();
    const eyes = camera.position.clone().normalize();
    const meshes = scene.children.filter(
      (x): x is T.Mesh => x instanceof T.Mesh,
    );
    meshes.sort(
      (a, b) =>
        a.userData.layer - b.userData.layer ||
        a.position.dot(eyes) - b.position.dot(eyes),
    );
    for (const item of meshes) {
      const { w: dx, h: dy, d: dz } = item.userData;
      const v = Array.from({ length: 8 }, (_, i) =>
        new T.Vector3(
          i & 1 ? dx / 2 : -dx / 2,
          i & 2 ? dy / 2 : -dy / 2,
          i & 4 ? dz / 2 : -dz / 2,
        )
          .applyMatrix4(item.matrixWorld)
          .project(camera),
      );
      const faces = [
        [0, 2, 6, 4],
        [1, 5, 7, 3],
        [0, 4, 5, 1],
        [2, 3, 7, 6],
        [0, 1, 3, 2],
        [4, 6, 7, 5],
      ];
      faces.forEach((face, i) => {
        const normal = new T.Vector3()
          .setComponent(Math.floor(i / 2), i % 2 === 0 ? -1 : 1)
          .applyQuaternion(item.quaternion);
        if (normal.dot(eyes) <= 0) return;
        const material = item.material as
          T.MeshBasicMaterial | T.MeshStandardMaterial;
        const color = material.color.clone();
        if (!(material instanceof T.MeshBasicMaterial))
          color.multiplyScalar(0.38 + Math.max(0, normal.dot(light)) * 0.83);
        ctx.fillStyle = color.getStyle();
        ctx.beginPath();
        for (const k of face)
          ctx.lineTo(((1 + v[k].x) * w) / 2, ((1 - v[k].y) * h) / 2);
        ctx.closePath();
        ctx.fill();
      });
    }
  }
}
