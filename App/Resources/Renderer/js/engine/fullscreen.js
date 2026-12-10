import * as THREE from '../../vendor/three.module.min.js';

/** A quad that covers the whole window whatever the camera does (its vertex shader ignores it). */
export function fullscreenQuad(material) {
  material.depthTest = false;
  material.depthWrite = false;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}
