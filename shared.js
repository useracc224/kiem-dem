import * as THREE from 'three'

export const TAU = Math.PI * 2
// Phones and tablets: smaller pictures, fewer animation frames, less grass (thu/dang.py makes the files). ?nhe forces it.
export const LITE = matchMedia('(hover:none) and (pointer:coarse)').matches || new URLSearchParams(location.search).has('nhe')
export const ASSETS = LITE ? './assets/nhe/' : './assets/'
export const rand = (a = 1, b = 0) => b + Math.random() * (a - b)
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

// Tiling noise in one texture. R: soft clouds, G: long brush streaks, B: cells, A: fine grit.
function noiseTexture(size = 256) {
  let seed = 11
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const lattice = (px, py) => {
    const v = Float32Array.from({ length: px * py }, R)
    return (x, y) => {
      const fx = x * px, fy = y * py, ix = Math.floor(fx), iy = Math.floor(fy)
      let u = fx - ix, w = fy - iy
      u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w)
      const at = (a, b) => v[((b % py) + py) % py * px + ((a % px) + px) % px]
      return (at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - w) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * w
    }
  }
  const fbm = (px, py, oct) => {
    const L = Array.from({ length: oct }, (_, i) => lattice(px << i, py << i))
    return (x, y) => { let s = 0, a = 0.5, t = 0; for (const l of L) { s += l(x, y) * a; t += a; a *= 0.55 } return s / t }
  }
  const soft = fbm(4, 4, 5), streak = fbm(3, 24, 4), grit = fbm(32, 32, 3)
  const pts = Array.from({ length: 64 }, (_, i) => [((i % 8) + R()) / 8, ((i >> 3) + R()) / 8])
  const cells = (x, y) => {
    let d = 9
    for (const [a, b] of pts) { const u = Math.abs(x - a), w = Math.abs(y - b); d = Math.min(d, Math.hypot(Math.min(u, 1 - u), Math.min(w, 1 - w))) }
    return d * 8
  }
  const data = new Uint8Array(size * size * 4), spread = (v) => clamp((v - 0.5) * 1.7 + 0.5) * 255
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, u = x / size, w = y / size
    data[i] = spread(soft(u, w)); data[i + 1] = spread(streak(u, w)); data[i + 2] = clamp(cells(u, w)) * 255; data[i + 3] = spread(grit(u, w))
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true
  return t
}

// Uniforms every hand-written shader shares. uLights: xyz position, w radius; uGlow: colour times strength.
export const U = {
  uTime: { value: 0 },
  uNoise: { value: noiseTexture() },
  uHero: { value: new THREE.Vector3() },
  uMoon: { value: new THREE.Vector3(-0.45, 0.78, -0.42).normalize() },
  uMoonColor: { value: new THREE.Color(0.42, 0.5, 0.82) },
  uAmbient: { value: new THREE.Color(0.1, 0.09, 0.17) },
  uLights: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -99, 0, 1)) },
  uGlow: { value: Array.from({ length: 4 }, () => new THREE.Color(0, 0, 0)) },
  uShock: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, -99, 0)) }, // x, z, start time, strength
  uEclipse: { value: 0 },
  uHeroDepth: { value: 15 },
  uLake: { value: new THREE.Vector4(0, 0, 1, 0) }, // x, z, radius, how far the grass has gone under
  uAspect: { value: 1.6 },
}
export const COMMON = /* glsl */`
uniform float uTime, uEclipse, uHeroDepth, uAspect; uniform sampler2D uNoise; uniform vec3 uHero, uMoon, uMoonColor, uAmbient;
uniform vec4 uLights[4]; uniform vec3 uGlow[4]; uniform vec4 uShock[3]; uniform vec4 uLake;
vec3 fxLight(vec3 p, vec3 n){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 d=uLights[i].xyz-p; float r=length(d)/uLights[i].w; if(r<1.){ float f=1.-r*r; c+=uGlow[i]*f*f*(.35+.65*max(0.,dot(n,d/(r*uLights[i].w+.001)))); } } return c; }
`
// Gold has hardly a colour of its own: it is dark where it mirrors the forest and bright where it mirrors sky and fire.
// Goes into paint() as extra.frag; k: how much of the plain light stays.
export const GILT = (k = 0.4) => `{ vec3 rv=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix); float sky=smoothstep(.15,.95,rv.y+brush*.35), side=smoothstep(.45,.95,dot(rv,normalize(vec3(.75,.15,.65)))+brush*.2);
  outgoingLight=outgoingLight*${k}+diffuseColor.rgb*diffuseColor.rgb*(vec3(.95,.85,.75)*sky*sky+vec3(1.5,.8,.35)*side*side); }`
// three.js lends one shadow material to every body and does not notice when only the side of the skin differs; which shader gets
// built then hangs on who was drawn before, and a new one may be due in the middle of a fight. Double-sided bodies bring their own.
export const ownShadow = (mesh) => { mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) }
export const uniforms = (own = {}) => ({ ...U, ...own })

// Hand-painted finish for standard materials: broken light bands, a cold moon rim, and glow from spells.
// fade: melts away in front of the hero so nothing hides the fight. true: only round the hero; 'all': anywhere on
// the screen, except the foot of the tree, which still shows what blocks the way.
export function paint(mat, { rim = 0.9, fade = false, extra } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U)
    s.vertexShader = 'varying vec3 vWorld;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp=vec4(transformed,1.);
      #ifdef USE_BATCHING
      #endif
      #ifdef USE_INSTANCING
      wp=instanceMatrix*wp;
      #endif
      vWorld=(modelMatrix*wp).xyz; }`)
    s.fragmentShader = 'varying vec3 vWorld;\n' + COMMON + s.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${fade ? `{ vec2 sc=vViewPosition.xy/vViewPosition.z; float gap=uHeroDepth-vViewPosition.z-1.2;
          float hole=smoothstep(0.,2.,gap)*${fade === 'all' ? 'smoothstep(1.1,2.4,vWorld.y)' : '(1.-smoothstep(.10,.2,length(sc)))'};
          float dz=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))); if(dz<hole*${fade === 'all' ? '1.01' : '.93'}) discard; }` : ''}`)
      .replace('#include <opaque_fragment>', `
        vec3 wn=inverseTransformDirection(normal,viewMatrix);
        float brush=texture2D(uNoise,vWorld.xz*.23+vWorld.y*.31).g-.5;
        float lum=dot(outgoingLight,vec3(.3,.55,.15));
        float band=smoothstep(.02,.05,lum+brush*.03)*.45+smoothstep(.12,.2,lum+brush*.1)*.35+smoothstep(.45,.62,lum+brush*.25)*.35;
        outgoingLight=mix(outgoingLight,outgoingLight*(.35+band*1.0),.6);
        float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.5);
        outgoingLight+=uMoonColor*fr*smoothstep(-.3,.7,dot(wn,uMoon)+wn.y*.4+brush*.6)*${rim.toFixed(2)};
        outgoingLight+=diffuseColor.rgb*fxLight(vWorld,wn);
        { vec2 hd=vWorld.xz-uHero.xz; outgoingLight+=diffuseColor.rgb*vec3(2.1,1.35,.85)*exp(-dot(hd,hd)*.13)*(.5+.5*wn.y); } // lantern glow: the eye finds the knight first
        ${extra?.frag ?? ''}
        #include <opaque_fragment>`)
    extra?.patch?.(s)
  }
  mat.customProgramCacheKey = () => `paint${rim}${fade}${extra?.key ?? ''}`
  return mat
}

export function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
