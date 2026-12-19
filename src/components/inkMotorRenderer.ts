/**
 * Toon ramp, feature edges and silhouette shader adapted from the Inkworks kit.
 * Copyright (c) 2026 exploraX. MIT license in public/licenses/inkworks.txt.
 * https://github.com/Moh4696/inkworks-skill/blob/8769b7d4191088a94448294d7bd28ae84d34906c/skills/inkworks/kit/js/kit.js
 */
import {
  BackSide,
  Color,
  DataTexture,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshToonMaterial,
  NearestFilter,
  ShaderMaterial,
} from "three";
import type { BufferGeometry } from "three";

export function createInkParts() {
  const ink = new Color("#161b26");
  const ramp = new DataTexture(
    new Uint8Array([
      150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255,
    ]),
    3,
    1,
  );
  ramp.minFilter = ramp.magFilter = NearestFilter;
  ramp.needsUpdate = true;

  const lines = new LineBasicMaterial({
    color: ink,
    transparent: true,
    opacity: 0.68,
  });
  const outline = new ShaderMaterial({
    uniforms: { uColor: { value: ink.clone() }, uPx: { value: 0.002 } },
    vertexShader: /* glsl */ `
      uniform float uPx;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        mv.xyz += n * uPx * max(-mv.z, 0.1);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() { gl_FragColor = vec4(uColor, 1.0); }`,
    side: BackSide,
  });

  function toon(hex: string) {
    return new MeshToonMaterial({
      color: hex,
      gradientMap: ramp,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
  }

  function part(
    geometry: BufferGeometry,
    material: MeshToonMaterial,
    edges = 30,
    silhouette = true,
  ) {
    const group = new Group();
    group.add(new Mesh(geometry, material));
    if (edges)
      group.add(new LineSegments(new EdgesGeometry(geometry, edges), lines));
    if (silhouette) group.add(new Mesh(geometry, outline));
    return group;
  }

  return {
    part,
    toon,
    setOutlineScale: (height: number) => {
      outline.uniforms.uPx.value = 0.48 / height;
    },
    dispose: () => ramp.dispose(),
  };
}
