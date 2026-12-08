// Three.js WebGL scene, night stadium lighting, shadows, and broadcast camera projection.

import * as THREE from '../vendor/three.module.min.js';

const _proj = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hit = new THREE.Vector3();

export function createScene3D(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x061020);
  scene.fog = new THREE.FogExp2(0x0b1c34, 0.00125);

  const camera = new THREE.PerspectiveCamera(33.5, 16 / 10, 1, 440);

  // Night stadium 3-point lighting: punchy floodlight key + controlled fill + strong player rim
  const hemi = new THREE.HemisphereLight(0x8bc2ff, 0x0f3d1d, 0.62);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0xc2dcff, 0.16);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xfff4de, 2.25);
  keyLight.position.set(22, 82, 34);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 14;
  keyLight.shadow.camera.far = 210;
  keyLight.shadow.camera.left = -68;
  keyLight.shadow.camera.right = 68;
  keyLight.shadow.camera.top = 46;
  keyLight.shadow.camera.bottom = -46;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.03;
  keyLight.shadow.radius = 2.2;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x9ecaff, 0.72);
  fillLight.position.set(-48, 54, -26);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xe6f6ff, 1.85);
  rimLight.position.set(0, 36, -78);
  scene.add(rimLight);

  // Subtle night sky dome gradient so upper stadium horizon reads with depth
  const skyGeo = new THREE.SphereGeometry(260, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x050b18) },
      horizonColor: { value: new THREE.Color(0x13284a) },
    },
    vertexShader: `
      varying float vH;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vH = clamp(normalize(wp.xyz).y, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      varying float vH;
      void main() {
        vec3 col = mix(horizonColor, topColor, pow(vH, 0.55));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  const cam = {
    camera,
    width: Math.max(1, window.innerWidth),
    height: Math.max(1, window.innerHeight),
    followX: 0,
    followZ: 0,
    wideMode: false,
    shakeTime: 0,
    shakeX: 0,
    shakeY: 0,
  };

  setWideBroadcastCamera(cam);
  resizeScene3D(renderer, cam, window.innerWidth, window.innerHeight);

  return { renderer, scene, cam };
}

export function resizeScene3D(renderer, cam, width, height) {
  cam.width = Math.max(1, width);
  cam.height = Math.max(1, height);
  cam.camera.aspect = cam.width / cam.height;
  cam.camera.updateProjectionMatrix();
  renderer.setSize(cam.width, cam.height, false);
}

export function setWideBroadcastCamera(cam) {
  cam.wideMode = true;
  cam.followX = 0;
  cam.followZ = 0;
  cam.camera.fov = 33.5;
  cam.camera.position.set(0, 91, 97.5);
  cam.camera.lookAt(0, 0, -1.2);
  cam.camera.updateProjectionMatrix();
  cam.camera.updateMatrixWorld();
}

export function updateBroadcastCamera(cam, ball, dt, rng) {
  if (cam.shakeTime > 0) {
    cam.shakeTime = Math.max(0, cam.shakeTime - dt);
    const amp = 1.2 * (cam.shakeTime / 0.35);
    cam.shakeX = (rng() * 2 - 1) * amp;
    cam.shakeY = (rng() * 2 - 1) * amp;
  } else {
    cam.shakeX = 0;
    cam.shakeY = 0;
  }

  if (cam.wideMode) {
    cam.camera.position.set(cam.shakeX, 91 + cam.shakeY, 97.5);
    cam.camera.lookAt(cam.shakeX * 0.4, 0, -1.2);
    cam.camera.updateMatrixWorld();
    return;
  }

  // Live broadcast follow camera tracks play horizontally from the main stand
  const targetX = Math.max(-20, Math.min(20, ball.x * 0.44));
  const targetZ = Math.max(-6, Math.min(6, ball.y * 0.16));
  const blend = 1 - Math.exp(-5.2 * dt);
  cam.followX += (targetX - cam.followX) * blend;
  cam.followZ += (targetZ - cam.followZ) * blend;

  const targetFov = 32;
  if (Math.abs(cam.camera.fov - targetFov) > 0.05) {
    cam.camera.fov += (targetFov - cam.camera.fov) * blend;
    cam.camera.updateProjectionMatrix();
  }

  cam.camera.position.set(cam.followX + cam.shakeX, 66 + cam.shakeY, 76 + cam.followZ);
  cam.camera.lookAt(cam.followX * 1.04, 0, cam.followZ - 1.5);
  cam.camera.updateMatrixWorld();
}

export function triggerCameraShake(cam, duration = 0.35) {
  cam.shakeTime = Math.max(cam.shakeTime, duration);
}

export function worldToScreen(cam, wx, wy, wz = 0) {
  _proj.set(wx, wz, wy);
  _proj.project(cam.camera);
  return {
    x: (_proj.x * 0.5 + 0.5) * cam.width,
    y: (-_proj.y * 0.5 + 0.5) * cam.height,
    visible: _proj.z >= -1 && _proj.z <= 1,
  };
}

export function screenToWorld(cam, sx, sy) {
  _ndc.set((sx / cam.width) * 2 - 1, -(sy / cam.height) * 2 + 1);
  _raycaster.setFromCamera(_ndc, cam.camera);
  const ok = _raycaster.ray.intersectPlane(_groundPlane, _hit);
  if (!ok) return { x: 0, y: 0 };
  return { x: _hit.x, y: _hit.z };
}
