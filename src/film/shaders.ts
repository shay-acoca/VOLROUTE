/** Custom materials: x-ray ghost, energy flow, laser sheet, floor, sky and light beams. */
import * as THREE from 'three';

/** Fresnel "x-ray" shell: edges glow, faces facing the camera almost vanish. Additive, clippable. */
export function ghostMaterial(color = new THREE.Color('#8fb6ff'), strength = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uStrength: { value: strength } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <clipping_planes_pars_vertex>
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        #include <begin_vertex>
        #include <project_vertex>
        #include <clipping_planes_vertex>
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mvPosition.xyz);
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <clipping_planes_pars_fragment>
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        #include <clipping_planes_fragment>
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float rim = pow(f, 3.0);
        vec3 c = uColor * (0.035 + rim * 1.6) * uStrength;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    clipping: true,
    toneMapped: false,
  });
}

/** Pulses running along a tube (uv.x follows the curve). Used for current and coolant. */
export function flowMaterial(color: THREE.ColorRepresentation, opts: { speed?: number; density?: number; width?: number } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uSpeed: { value: opts.speed ?? 1.2 },
      uDensity: { value: opts.density ?? 9 },
      uWidth: { value: opts.width ?? 0.18 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime, uAmount, uSpeed, uDensity, uWidth;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float x = fract(vUv.x * uDensity - uTime * uSpeed);
        float pulse = smoothstep(0.0, uWidth, x) * (1.0 - smoothstep(uWidth, uWidth * 2.2, x));
        float core = 0.25 + pulse * 2.6;
        float facing = pow(abs(dot(normalize(vN), normalize(vV))), 0.6);
        float ends = smoothstep(0.0, 0.03, vUv.x) * (1.0 - smoothstep(0.97, 1.0, vUv.x));
        gl_FragColor = vec4(uColor * core * facing * uAmount * ends, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

/** Thin vertical laser sheet (seen edge-on it is a line), bright core and soft halo. */
export function laserMaterial(color = new THREE.Color('#bcd4ff')) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uAmount: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uAmount; varying vec2 vUv;
      void main(){
        float d = abs(vUv.x - 0.5) * 2.0;
        float core = (1.0 - smoothstep(0.0, 0.08, d)) * 3.0 + (1.0 - smoothstep(0.0, 1.0, d)) * 0.12;
        float v = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
        gl_FragColor = vec4(uColor * core * v * uAmount, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

/** Volumetric-looking headlight cone: fades along its length and towards its edges. */
export function beamMaterial(color = new THREE.Color('#dfe9ff')) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uAmount: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uAmount; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        float along = pow(vUv.y, 1.6);
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.8);
        gl_FragColor = vec4(uColor * along * edge * 0.22 * uAmount, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

export interface FloorUniforms {
  [k: string]: THREE.IUniform;
  uStudio: { value: number };
  uRoad: { value: number };
  uHub: { value: number };
  uOffset: { value: number };
  uCar: { value: THREE.Vector3 };
  uFocus: { value: THREE.Vector2 };
  uHeadlights: { value: number };
  uLift: { value: number };
  uScanZ: { value: number };
  uLaser: { value: number };
  uNoise: { value: THREE.Texture };
  uTime: { value: number };
}

/**
 * Floor drawn over the planar reflection: dark lab epoxy, wet asphalt with lane markings, or the
 * charging hub's concrete with its bay. Lighting (light pool, headlight throw, contact shadow) is
 * analytic, so no shadow map is needed. Alpha decides how much reflection shows through.
 */
export function floorMaterial(noise: THREE.Texture) {
  const uniforms: FloorUniforms = {
    uStudio: { value: 1 },
    uRoad: { value: 0 },
    uHub: { value: 0 },
    uOffset: { value: 0 },
    uCar: { value: new THREE.Vector3() },
    uFocus: { value: new THREE.Vector2() },
    uHeadlights: { value: 0 },
    uLift: { value: 0 },
    uScanZ: { value: 10 },
    uLaser: { value: 0 },
    uNoise: { value: noise },
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uStudio, uRoad, uHub, uOffset, uHeadlights, uLift, uScanZ, uLaser, uTime;
      uniform vec3 uCar;
      uniform vec2 uFocus;
      uniform sampler2D uNoise;
      varying vec3 vW;
      float n(vec2 p){ return texture2D(uNoise, p).r; }
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.0)) + min(max(q.x,q.y),0.0) - r; }
      void main(){
        vec2 p = vW.xz;
        vec2 c = p - uCar.xz;
        float dist = length(p - uCar.xz);
        // contact shadow: body footprint + four tyres
        float body = box(c - vec2(0.0, 0.24), vec2(0.98, 2.15), 0.6);
        float ao = 1.0 - (1.0 - smoothstep(-0.35, 0.7, body)) * 0.86 * (1.0 - uLift * 0.75);
        vec2 w1 = vec2(0.98, 1.49), w2 = vec2(0.98, -1.31);
        float tyres = min(min(box(c - vec2(w1.x, w1.y), vec2(0.13, 0.16), 0.1), box(c - vec2(-w1.x, w1.y), vec2(0.13, 0.16), 0.1)), min(box(c - vec2(w2.x, w2.y), vec2(0.13, 0.16), 0.1), box(c - vec2(-w2.x, w2.y), vec2(0.13, 0.16), 0.1)));
        ao *= 1.0 - (1.0 - smoothstep(-0.05, 0.22, tyres)) * 0.8;

        // --- studio: black epoxy, soft overhead pool, faint grid
        float pool = exp(-pow(dist / 3.4, 2.0));
        float grid = 0.0;
        vec2 g = abs(fract(p / 1.0 - 0.5) - 0.5);
        grid = (1.0 - smoothstep(0.0, 0.012, min(g.x, g.y))) * 0.04 * exp(-dist / 7.0);
        vec3 studio = vec3(0.012, 0.013, 0.016) * (0.5 + n(p * 0.08) * 0.5) + vec3(0.06, 0.065, 0.075) * pool + vec3(0.25, 0.45, 1.0) * grid;
        // laser line across the floor during the x-ray scan
        studio += vec3(0.5, 0.7, 1.0) * uLaser * (1.0 - smoothstep(0.0, 0.03, abs(vW.z - uScanZ))) * exp(-abs(c.x) / 3.0) * 2.0;

        // --- road: asphalt aggregate, lane markings, wet streaks
        vec2 rp = vec2(p.x, p.y + uOffset);
        float agg = n(rp * 0.9) * 0.6 + n(rp * 7.0) * 0.4;
        vec3 asphalt = vec3(0.018, 0.019, 0.021) * (0.55 + agg * 0.9);
        float dash = step(fract(rp.y / 12.0), 0.5);
        float lane = (1.0 - smoothstep(0.06, 0.08, abs(abs(p.x) - 1.85))) * dash;
        float edge = 1.0 - smoothstep(0.07, 0.09, abs(abs(p.x) - 5.4));
        float road = (1.0 - smoothstep(6.4, 7.2, abs(p.x)));
        asphalt = mix(asphalt * 0.35, asphalt, road);
        asphalt += vec3(0.32) * (lane + edge) * road * (0.75 + agg * 0.3);
        // lamp pools every 40 m on both sides
        float lampZ = fract(rp.y / 40.0 + 0.5) - 0.5;
        float lamps = exp(-pow(lampZ * 40.0 / 7.0, 2.0)) * (exp(-pow((p.x - 6.0) / 4.0, 2.0)) + exp(-pow((p.x + 6.0) / 4.0, 2.0)));
        asphalt += vec3(1.0, 0.82, 0.62) * lamps * 0.05;

        // --- hub: polished concrete, painted bays, blue bay outline under the car
        float conc = n(p * 0.35) * 0.5 + n(p * 3.0) * 0.5;
        vec3 hub = vec3(0.026, 0.027, 0.03) * (0.75 + conc * 0.5);
        float bayX = abs(fract((p.x + 2.0) / 4.0) - 0.5) * 4.0;
        float bayLines = (1.0 - smoothstep(0.04, 0.06, abs(bayX - 2.0))) * step(abs(p.y), 3.2);
        hub += vec3(0.32) * bayLines;
        float bay = box(p - vec2(0.0, -0.1), vec2(1.35, 3.0), 0.2);
        hub += vec3(0.15, 0.4, 1.0) * (1.0 - smoothstep(0.0, 0.03, abs(bay))) * 1.1;
        hub += vec3(0.05, 0.055, 0.065) * exp(-pow(length(p) / 6.0, 2.0));

        vec3 col = studio * uStudio + asphalt * uRoad + hub * uHub;
        // headlight throw ahead of the car
        vec2 hl = c - vec2(0.0, 5.5);
        float throwL = exp(-pow(hl.x / (1.4 + max(hl.y, 0.0) * 0.25), 2.0) - pow(hl.y / 4.0, 2.0));
        col += vec3(0.85, 0.9, 1.0) * throwL * uHeadlights * 0.18;
        col *= ao;
        // horizon fade
        float fade = exp(-pow(length(p - uFocus) / 30.0, 2.0));
        // far away the floor melts into the colour of the sky at the horizon: no visible edge
        vec3 horizon = vec3(0.026, 0.032, 0.044) * uStudio + vec3(0.03, 0.036, 0.05) * (uRoad + uHub);
        col = mix(horizon, col, fade);
        float alpha = mix(0.9, 0.84, uHub);
        alpha = mix(alpha, 0.78, uRoad);
        gl_FragColor = vec4(col, mix(1.0, alpha, fade));
      }`,
    transparent: true,
    depthWrite: false,
  });
  return { mat, uniforms };
}

/** Sky dome: black studio, night sky with a warm horizon glow and hills, or the hub's night. */
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uStudio: { value: 1 }, uRoad: { value: 0 }, uHub: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uStudio, uRoad, uHub; varying vec3 vD;
      float h(float a){ return sin(a*3.0)*0.012 + sin(a*7.3+1.2)*0.008 + sin(a*17.0)*0.003; }
      void main(){
        float y = vD.y;
        float az = atan(vD.x, vD.z);
        vec3 studio = vec3(0.006, 0.007, 0.009) + vec3(0.02, 0.025, 0.035) * exp(-pow(y / 0.12, 2.0));
        vec3 night = mix(vec3(0.03, 0.04, 0.06), vec3(0.004, 0.006, 0.014), smoothstep(0.0, 0.5, y));
        night += vec3(0.22, 0.12, 0.06) * exp(-pow(y / 0.05, 2.0)) * (0.6 + 0.4 * sin(az * 2.0 + 1.0));
        float hill = step(y, 0.02 + h(az));
        night = mix(night, vec3(0.006, 0.007, 0.01), hill);
        vec3 col = studio * uStudio + night * (uRoad + uHub);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });
}
