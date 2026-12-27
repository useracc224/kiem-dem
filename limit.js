// What belongs to the mage alone: the moon, the sun, the space that keeps blows off her, and the endless void.
import * as THREE from 'three'
import { TAU, U, COMMON, uniforms, clamp, smooth, rand } from './shared.js'
import { VOID, BLUE, SWEEP, PAIR, PURPLE, LIMIT } from './combat.js'

const PAINTED = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }
// The moon draws in, the sun drives out, and the two together leave nothing. The names in the rules are older than the pictures.
export const LAPIS = [0.62, 0.8, 1.25], RUBY = [1.6, 0.72, 0.09], VIOLA = [1.35, 1.02, 0.62]
const MOST = 8, TRACKS = 3

// What hangs in the air. The moon swallows, the sun pushes out, the pair turns round itself, silver on one side and gold on the other. The shell is what a blow meets.
function balls() {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2)), iP = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage), iK = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('iP', iP); g.setAttribute('iK', iK); g.instanceCount = 0
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...PAINTED, uniforms: uniforms(),
    // iP: place and size of the picture (the ball itself is 0.4 of it); iK: 0 moon 1 sun 2 both 3 shell, strength, seed, heading.
    vertexShader: COMMON + /* glsl */`attribute vec4 iP,iK; varying vec2 v; varying vec4 k;
      void main(){ v=position.xy; k=iK; vec4 q=viewMatrix*vec4(iP.xyz,1.); q.xy+=v*iP.w; gl_Position=projectionMatrix*q;
        // Tested as if it hung nearer, or the ground would cut the glow along a straight line.
        vec4 z=projectionMatrix*(q+vec4(0.,0.,min(iP.w*.9,-q.z*.6),0.)); gl_Position.z=z.z/z.w*gl_Position.w; if(iK.x>2.5){ vec3 d=normalize((viewMatrix*vec4(sin(iK.w),0.,cos(iK.w),0.)).xyz); k.w=atan(d.y,d.x); } }`,
    fragmentShader: COMMON + /* glsl */`varying vec2 v; varying vec4 k;
      #define N(p) textureLod(uNoise,p,0.)
      float thread(float a,float r,float n,float s){ float x=a*n+s*7.+(N(vec2(r*.7-uTime*.5+s,s*3.+floor(uTime*16.)*.13)).r-.5)*2.6*r; return smoothstep(.035,.0,abs(fract(x)-.5)*r*6.2832/n); }
      void main(){ float r=length(v), a=atan(v.y,v.x)/6.2832, t=uTime; vec4 c=vec4(0.); float out1=smoothstep(1.,.62,r);
        if(k.x>2.5){ // rings run over the skin from where the blow stopped, a hand's breadth away
          float R=.86, on=smoothstep(R,R-.02,r), z=sqrt(max(0.,1.-r*r/(R*R))), rim=pow(1.-z,2.6); vec2 h=vec2(cos(k.w),sin(k.w))*.62; float d=length(v-h), w=(1.-k.y)*1.5; float ring=exp(-pow((d-w)*11.,2.))+.6*exp(-pow((d-w*.62)*13.,2.))+.35*exp(-pow((d-w*.3)*14.,2.));
          float near=exp(-d*2.1); c=vec4((vec3(.35,.7,1.5)*rim*(.25+near)+vec3(.7,1.,1.6)*ring*(.25+near)*.8)*on*k.y,0.); gl_FragColor=clamp(c,0.,3.); if(max(c.r,c.b)<.004) discard; return; }
        float R=.4, z=sqrt(max(0.,1.-r*r/(R*R))), on=smoothstep(R+.012,R-.012,r), e=max(0.,r-R);
        if(k.x<.5){ // a small moon with its seas; the tide winds inward round it and speeds up as it falls
          float s=a*6.2832+2.2*log(r+.03)+t*5., n=N(vec2(cos(s),sin(s))*.24+vec2(r*.5+t*.35,k.z)).r, m=N(vec2(s*.3183,r*.8+t*.6)).g;
          float arms=smoothstep(.5,.85,n*.7+m*.45)*out1*exp(-e*3.4); vec2 q=v/(R*(.55+.45*z))*.16+vec2(t*.03+k.z,k.z*.7); float sea=smoothstep(.44,.6,N(q).r), pit=N(q*2.6).b, lit=clamp(dot(vec3(v/R,z),normalize(vec3(-.55,.5,.75))),0.,1.); vec3 body=mix(vec3(.9,.95,1.05),vec3(.3,.36,.52),sea)*(.72+.45*smoothstep(.12,.5,pit))*(.08+1.05*pow(lit,.8))+vec3(.45,.6,1.)*pow(1.-z,4.)*.6;
          c=vec4(body*on+(1.-on)*(vec3(.4,.52,.92)*(arms*.8+exp(-e*9.)*.5)+vec3(.85,.95,1.2)*exp(-e*34.)*.6),on*.96+(1.-on)*exp(-e*6.)*.3*out1); }
        else if(k.x<1.5){ // everything runs away from it
          float n=N(vec2(a*3.+k.z,r*.55-t*1.7)).g, m=N(vec2(a*7.-k.z,r*.4-t*2.6)).r, beat=.85+.15*sin(t*38.); float rays=pow(smoothstep(.45,.95,n*.65+m*.5),1.5)*out1*exp(-e*2.6);
          float f=abs(fract(a*14.)-.5)*2., star=smoothstep(.03,-.03,r/R-mix(.28,.86,pow(1.-f,1.5))), hoop=smoothstep(.05,.02,abs(r/R-.93)); vec3 body=mix(vec3(.42,.1,.0),vec3(1.05,.36,.03),smoothstep(.3,.75,n*.6+m*.5))*mix(.6,1.,z); body=mix(body,vec3(1.75,1.15,.42),max(star,hoop)*beat);
          c=vec4(body*on+(1.-on)*(vec3(1.45,.58,.07)*(rays*1.15+exp(-e*8.)*.7)+vec3(1.6,1.15,.5)*exp(-e*40.)*.6),on*.96+(1.-on)*exp(-e*7.)*.25*out1); }
        else { // both at once
          float s=a*6.2832-1.5*log(r+.05)-t*3.4, n=N(vec2(cos(s),sin(s))*.3+k.z).r, m=N(v*.9+vec2(t*.21,-t*.34)).r, q=N(v*1.7-vec2(t*.4,t*.17)).b; float veins=smoothstep(.2,.03,q)*z;
          float side=v.x*cos(t*4.)+v.y*sin(t*4.)+.12*sin(r*9.-t*3.), seam=exp(-abs(side)*38.); vec3 moon=mix(vec3(.85,.92,1.05),vec3(.28,.34,.5),smoothstep(.45,.6,m)), day=mix(vec3(.55,.17,.01),vec3(1.25,.62,.1),smoothstep(.4,.8,n)); vec3 body=mix(moon,day,smoothstep(-.02,.02,side))*(.45+.7*z)+vec3(1.4,1.25,.95)*(seam*.9+pow(1.-z,4.)*.7)+vec3(1.,.9,.7)*veins*.2;
          float bolts=(thread(a,r,5.,k.z)+thread(a+.31,r,4.,k.z+.4))*exp(-e*3.2)*smoothstep(R-.03,R+.05,r)*out1, arms=smoothstep(.5,.9,n*.75+m*.4)*exp(-e*3.6)*out1;
          c=vec4(body*on+(1.-on)*(mix(vec3(.4,.52,.95),vec3(1.2,.55,.1),smoothstep(-.2,.2,side))*(arms*.7+exp(-e*9.)*.5))+vec3(1.4,1.2,.85)*bolts*.4,on*.97+(1.-on)*(exp(-e*5.)*.45*out1+arms*.25)); }
        c*=k.y; if(!(max(c.a,max(c.r,max(c.g,c.b)))>.004)) discard; gl_FragColor=clamp(c,0.,3.); }`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 7
  let n = 0
  return { mesh, start() { n = 0 }, put(type, x, y, z, size, k, seed = 0, way = 0) { if (n < MOST) { iP.array.set([x, y, z, size], n * 4); iK.array.set([type, k, seed, way], n++ * 4) } }, done() { g.instanceCount = n; mesh.visible = n > 0; iP.needsUpdate = iK.needsUpdate = true } }
}

// What the colours do to the ground: the moon winds it in, the sun drives rings out of it, and round her the last few steps never end.
function grounds() {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)), iP = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage), iK = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('iP', iP); g.setAttribute('iK', iK); g.instanceCount = 0
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...PAINTED, uniforms: uniforms(), polygonOffset: true, polygonOffsetFactor: -4,
    vertexShader: COMMON + 'attribute vec4 iP,iK; varying vec2 v; varying vec4 k; void main(){ v=vec2(position.x,position.z); k=iK; vec3 w=vec3(iP.x+position.x*iP.w,iP.y,iP.z+position.z*iP.w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: COMMON + /* glsl */`varying vec2 v; varying vec4 k;
      #define N(p) textureLod(uNoise,p,0.)
      void main(){ float r=length(v), a=atan(v.y,v.x), t=uTime, edge=smoothstep(1.,.7,r); vec4 c;
        if(k.x<.5){ float s=a+3.*log(r+.05)+t*4.5, n=N(vec2(cos(s),sin(s))*.33+vec2(t*.3+r*.4,k.z)).r, m=N(vec2(s*.4775,r*.7+t*.5)).g; float arms=smoothstep(.45,.8,n*.65+m*.5)*edge, pit=smoothstep(.34,.0,r); c=vec4(vec3(.3,.4,.78)*arms*(.25+.75*smoothstep(.9,.15,r))+vec3(.7,.85,1.2)*exp(-pow((r-.2)*13.,2.))*.4,(arms*.4+pit*.75)*edge); c.rgb*=1.-pit*.8; }
        else if(k.x<1.5){ float n=N(vec2(a*.955,r*.4-t*.8)).g, w=fract(r*2.2-t*1.6), ring=smoothstep(.0,.75,w)*smoothstep(1.,.85,w); c=vec4(vec3(1.2,.5,.07)*(ring*.42*(.5+n)+smoothstep(.5,.9,n)*.35)*edge*smoothstep(.1,.3,r),0.); }
        else { // space folding round her: rings that crowd together the nearer they come and never arrive
          float x=1./(1.02-r*.98), w=fract(x*.42+t*.1), l=smoothstep(.12,.0,min(w,1.-w))*smoothstep(.98,.8,r)*smoothstep(.22,.55,r), n=N(v*.5+t*.02).r; c=vec4(vec3(.22,.5,1.2)*(l*.2*(.4+n)+smoothstep(.02,.0,abs(r-.955))*.16),0.); }
        c*=k.y; if(!(max(c.a,max(c.r,c.b))>.004)) discard; gl_FragColor=c; }`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 2
  let n = 0
  return { mesh, start() { n = 0 }, put(type, x, z, size, k, seed = 0) { if (n < MOST) { iP.array.set([x, 0.055 + 0.004 * n, z, size], n * 4); iK.array.set([type, k, seed, 0], n++ * 4) } }, done() { g.instanceCount = n; mesh.visible = n > 0; iP.needsUpdate = iK.needsUpdate = true } }
}

// Where the two have passed there is no ground: a clean black groove whose lips glow and close.
function tracks(scene) {
  const flat = new THREE.PlaneGeometry(1, 2, 1, 1).translate(0.5, 0, 0).rotateX(-Math.PI / 2)
  const all = Array.from({ length: TRACKS }, () => {
    const m = new THREE.Mesh(flat, new THREE.ShaderMaterial({
      ...PAINTED, uniforms: uniforms({ uLong: { value: 1 }, uAge: { value: 1 }, uSeed: { value: 0 } }), polygonOffset: true, polygonOffsetFactor: -3,
      vertexShader: 'varying vec2 v; void main(){ v=vec2(position.x,position.z); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: COMMON + /* glsl */`uniform float uLong,uAge,uSeed; varying vec2 v;
        void main(){ float x=v.x*uLong, n=textureLod(uNoise,vec2(x*.09+uSeed,v.y*.12),0.).r, m=textureLod(uNoise,vec2(x*.22-uTime*.05,v.y*.3+uSeed),0.).g; float shut=smoothstep(.45,1.,uAge), w=(.86+.16*(n-.5))*sqrt(smoothstep(-.1,2.2,x))*(1.-shut*(.75+.5*n)), y=abs(v.y), e=w-y, ends=smoothstep(0.,.5,x)*smoothstep(uLong,uLong-.8,x);
          float pit=smoothstep(-.02,.03,e), lip=exp(-abs(e)*42.)+.16*exp(-abs(e)*9.), hot=1.-smoothstep(0.,.35,uAge); float star=smoothstep(.985,1.,fract(sin(dot(floor(vec2(x*5.,v.y*14.)),vec2(12.9,78.2)))*43758.5)); vec3 c=vec3(.004,.006,.014)*pit+mix(vec3(.75,.9,1.3),vec3(1.5,.75,.16),step(0.,v.y))*lip*(.28+.7*hot)*(1.-shut)+vec3(.12,.15,.3)*smoothstep(.5,.9,m)*pit*(.2+hot*.45)+vec3(1.,.9,.75)*star*pit*.5*(1.-shut);
          float al=max(pit*.95,lip*.4*(1.-shut))*ends; if(al<.01) discard; gl_FragColor=vec4(c*ends,al); }`,
    }))
    m.visible = false; m.renderOrder = 2; m.frustumCulled = false; scene.add(m)
    return { m, t: 9, shot: null }
  })
  let next = 0
  return {
    all,
    clear() { for (const q of all) { q.t = 9; q.shot = null; q.m.visible = false } },
    update(dt, V) {
      if (V && !V.drawn) { V.drawn = true; const q = all[next++ % TRACKS]; q.t = 0; q.shot = V; q.m.position.set(V.x, 0.06, V.z); q.m.rotation.y = V.a - Math.PI / 2; q.m.material.uniforms.uSeed.value = Math.random() }
      for (const q of all) {
        q.t += dt; const u = q.m.material.uniforms, S = q.shot
        q.m.visible = Boolean(S) && q.t < 3.2
        if (q.m.visible) { q.m.scale.set(Math.max(0.1, S.far), 1, S.half); u.uLong.value = Math.max(0.1, S.far); u.uAge.value = clamp(q.t / 3.2) }
      }
    },
  }
}

// ---------- the lake under the sky ----------
const SPACE = /* glsl */`
  #define T(p) textureLod(uNoise,p,0.)
  float hash2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float stars(vec2 p,float n,float size){ vec2 q=p*n, id=floor(q), f=fract(q)-.5; float h=hash2(id); vec2 o=(vec2(hash2(id+3.1),hash2(id+7.7))-.5)*.7; return step(.72,h)*smoothstep(size,.0,length(f-o))*(.4+.6*sin(uTime*(1.+3.*h)+h*40.)*.5+.3); }
  vec3 deep(vec2 p){ float n=T(p*.021+uTime*.003).r, m=T(p*.05-uTime*.004+n*.12).r, d=T(p*.012+.4).r, f=T(p*.11+m*.1).g; vec3 c=vec3(.003,.005,.02)+vec3(.02,.07,.27)*pow(smoothstep(.4,.95,n*.7+m*.35),2.)*(.5+f)+vec3(.02,.11,.15)*pow(smoothstep(.5,1.,m*.6+d*.5),2.)*(.4+f); return c; }`
export function createLimit(scene) {
  const ball = balls(), ground = grounds(), track = tracks(scene), R = VOID.radius
  // What is underfoot is a lake with the sky in it, and rings run over it from where somebody stands.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    ...PAINTED, uniforms: uniforms({ uGrow: { value: 0 }, uGone: { value: 0 }, uR: { value: R }, uMid: { value: new THREE.Vector2() } }), polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'varying vec2 v; varying vec3 w; void main(){ v=position.xz; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: COMMON + SPACE + /* glsl */`uniform float uGrow,uGone,uR; uniform vec2 uMid; varying vec2 v; varying vec3 w;
      void main(){ float r=length(v), a=atan(v.y,v.x)/6.2832; if(r>1.||uGrow<.01) discard; vec3 look=normalize(w-cameraPosition); vec2 s=look.xz/max(.2,-look.y);
        // Layers lie at different depths, so they slide against each other as she walks.
        vec3 c=deep(w.xz+s*7.)*1.1; c+=vec3(.75,.9,1.3)*stars(w.xz+s*3.,1.1,.075)*.9+vec3(.6,.75,1.3)*stars(w.xz+s*9.,.75,.085)*.75+vec3(1.,.8,1.2)*stars(w.xz+s*16.,.5,.09)*.6;
        // It is water, and quite still: a slow swell, and the moon's road lying across it.
        float sw=T(vec2(w.x*.07,w.z*.34-uTime*.02)).g, road=exp(-pow((w.x-uMid.x)*.34,2.))*smoothstep(-1.,.5,-v.y); c=c*.62+vec3(.004,.02,.03)+vec3(.62,.78,.95)*road*smoothstep(.55,.85,sw*.75+T(vec2(w.x*.16,w.z*.9+uTime*.05)).r*.45)*.2;
        float d=distance(w.xz,uHero.xz); for(int i=0;i<3;i++){ float q=distance(w.xz,uShock[i].xy), t=uTime-uShock[i].z; if(t>0.&&t<1.6) c+=vec3(.25,.5,1.2)*exp(-pow((q-t*9.)*1.4,2.))*exp(-t*2.)*uShock[i].w*.5; }
        c+=vec3(.3,.55,1.2)*smoothstep(.05,.0,abs(fract(d*.55-uTime*.4)-.5))*exp(-d*.75)*.45; c+=fxLight(w,vec3(0.,1.,0.))*.05;
        float n=T(vec2(a*2.,uTime*.05)).g; c+=vec3(.75,.95,1.5)*(smoothstep(.007,.0,abs(r-.985))*.9+exp(-abs(r-.985)*34.)*.22*(.3+1.1*n)); if(T(w.xz*.13).r<uGone*1.1-.05) discard; float al=smoothstep(1.,.992,r)*uGrow*.985; gl_FragColor=vec4(c*al,al); }`,
  }))
  // The far wall of it, seen only from inside.
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    ...PAINTED, side: THREE.BackSide, uniforms: uniforms({ uGrow: { value: 0 }, uGone: { value: 0 } }),
    vertexShader: 'varying vec2 v; varying vec3 w; void main(){ v=vec2(atan(position.x,position.z),position.y); vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: COMMON + SPACE + /* glsl */`uniform float uGrow,uGone; varying vec2 v; varying vec3 w;
      void main(){ vec2 p=vec2(v.x*15.,w.y); float top=1.-smoothstep(.45,1.,v.y+(T(p*.05).r-.5)*.5); vec3 c=deep(p*1.2+40.)*1.5+vec3(.75,.9,1.3)*stars(p,.9,.08)+vec3(.9,.75,1.3)*stars(p+9.,.55,.09)*.8; float al=top*uGrow; if(T(p*.1).r<uGone*1.1-.05||al<.01) discard; gl_FragColor=vec4(c*al,al*.96); }`,
  }))
  // The moon over it, with the banyan and the man who sits under it.
  const eye = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    ...PAINTED, uniforms: uniforms({ uGrow: { value: 0 }, uHot: { value: 0 } }),
    vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: COMMON + /* glsl */`uniform float uGrow,uHot; varying vec2 v;
      #define T(p) textureLod(uNoise,p,0.)
      float blob(vec2 p,vec2 c,float r){ return length(p-c)-r; }
      void main(){ float r=length(v); if(r>1.) discard; float R=.6, on=smoothstep(R+.006,R-.006,r); vec2 p=v/R;
        // Its seas, and light that falls off towards the rim.
        float n=T(p*.21+.3).r, m=T(p*.55+.1).g; vec3 c=mix(vec3(.62,.7,.8),vec3(1.12,1.1,1.),smoothstep(.3,.7,n*.7+m*.3))*(1.-.3*pow(min(1.,length(p)),3.));
        // The banyan: a crown of leaves, a trunk, roots that hang from the boughs, and he at its foot.
        vec2 q=p-vec2(.08,-.06); float leaf=(T(p*1.3).r-.5)*.16+(T(p*3.1).g-.5)*.07; float d=min(min(blob(q,vec2(0.,.34),.25),blob(q,vec2(-.27,.22),.17)),min(blob(q,vec2(.29,.24),.18),blob(q,vec2(.1,.5),.15)))+leaf;
        float trunk=abs(q.x+.03*sin(q.y*9.))-(.045+.09*pow(clamp(-q.y*1.6,0.,1.),2.)); d=min(d,max(trunk,abs(q.y+.08)-.42)); float hang=abs(fract(q.x*11.)-.5)*.09-.008; d=min(d,max(max(hang,abs(q.x)-.36),max(q.y-.2,-q.y-.18-.25*T(vec2(floor(q.x*11.)*.13,.5)).r)));
        float hill=q.y+.47+.09*q.x*q.x; d=min(d,hill+(m-.5)*.03); d=min(d,min(blob(q,vec2(-.3,-.31),.045),max(blob(q*vec2(1.,.75),vec2(-.3,-.32),.085),q.y+.34)));
        c=mix(vec3(.12,.17,.25),c,smoothstep(-.012,.012,d)); 
        // A ring of thin cloud, as before rain.
        float a=atan(v.y,v.x), halo=exp(-pow((r-.84)*17.,2.))*(.25+.5*T(vec2(a*.4775,uTime*.02)).r), glow=exp(-max(0.,r-R)*7.)*(1.-on)*.34; vec3 o=c*on*.95+vec3(.55,.75,.95)*(halo*.35+glow); o*=1.+uHot*.6;
        float g=smoothstep(0.,1.,uGrow)*smoothstep(1.,.93,r); gl_FragColor=vec4(o*g,max(on,glow*.4)*g); }`,
  }))
  for (const [m, order] of [[wall, 0], [floor, 1], [eye, 2]]) { m.visible = false; m.renderOrder = order; m.frustumCulled = false; scene.add(m) }
  floor.position.y = 0.04
  scene.add(ball.mesh, ground.mesh)
  let wide = 0, gone = 1, ward = null, hot = 0, fold = 0, was = 0
  const pull = (fx, x, y, z, r, color, n) => { for (; n > 0; n--) { const a = rand(TAU), q = rand(r, r * 0.45), h = rand(1.3, -0.9); fx.spark(x + Math.sin(a) * q, Math.max(0.1, y + h), z + Math.cos(a) * q, -Math.sin(a) * q * 3 + Math.cos(a) * 4, -h * 3, -Math.cos(a) * q * 3 - Math.sin(a) * 4, 0.36, color, 0) } }
  const push = (fx, x, y, z, color, n, s = 7) => { for (; n > 0; n--) { const a = rand(TAU), v = rand(s, s * 0.4); fx.spark(x, y, z, Math.sin(a) * v, rand(3, -2), Math.cos(a) * v, 0.35, color, 0) } }
  const many = (dt, k) => Math.floor(dt * k + Math.random())
  return {
    floor, wall, eye, balls: ball.mesh, grounds: ground.mesh, tracks: track.all.map((q) => q.m),
    clear() { wide = 0; gone = 1; ward = null; hot = fold = 0; track.clear(); for (const i of [2, 3]) U.uGlow.value[i].set(0, 0, 0) },
    ward(a, broken) { ward = { t: 0, a, life: broken ? 0.7 : 0.4, size: broken ? 2.5 : 1.7 } },
    flare() { hot = 1.5 },
    update(dt, g, fx, hero) {
      const p = g.player, t = U.uTime.value, B = g.blue, W = g.sweep, V = g.purple, Z = g.void
      ball.start(); ground.start()
      if (B) {
        const k = Math.min(1, B.t / 0.12), s = (0.8 + 0.75 * B.k + (B.ripe ? 0.08 * Math.sin(t * 34) : 0)) * k
        ball.put(0, B.x, 1.15 + 0.15 * B.k, B.z, s * 1.6, 1, 0.2); ground.put(0, B.x, B.z, (BLUE.radius * 0.55 + 1.4 * B.k) * k, 0.55 + 0.45 * B.k, 0.3)
        pull(fx, B.x, 1.2, B.z, 3.4, LAPIS, many(dt, 60 + 70 * B.k)); fx.hold(3, B.x, 1.4, B.z, 7 + 2 * B.k, LAPIS.map((v) => v * (1.1 + B.k)))
      }
      if (g.red) { ball.put(1, g.red.x, 1.25, g.red.z, 1.15, 1, 0.5); push(fx, g.red.x, 1.25, g.red.z, RUBY, many(dt, 160), 4); fx.hold(2, g.red.x, 1.4, g.red.z, 7, RUBY.map((v) => v * 1.5)) }
      if (W) { const k = Math.min(1, W.t / 0.2); ball.put(0, W.x, 1.4, W.z, 2.7 * k, 1, 0.7); ground.put(0, W.x, W.z, 3.7 * k, 0.9, 0.8); pull(fx, W.x, 1.3, W.z, 3.8, LAPIS, many(dt, 150)); fx.hold(3, W.x, 1.6, W.z, 9, LAPIS.map((v) => v * 2)) }
      const join = p.move === 'purple' && p.hit === 0 ? clamp(p.mt / 0.56) : 0
      for (const [o, type, i, color] of [[g.lapis, 0, 3, LAPIS], [g.ruby, 1, 2, RUBY]]) {
        if (!o) continue
        const k = Math.min(1, o.t / 0.16) * (1.15 - 0.45 * join), y = 1.7 + 0.1 * Math.sin(t * 3 + type * 2) - 0.35 * join, beat = type ? 1 + 0.12 * Math.max(0, Math.sin(o.t / PAIR.every * TAU)) : 1
        if (p.move === 'purple' && p.mt > 0.6) continue // they are one by now
        ball.put(type, o.x, y, o.z, 2.5 * k * beat, 1, type * 0.4 + 0.1); if (!join) ground.put(type, o.x, o.z, (type ? PAIR.pulse[0] : PAIR.pull * 0.6) * k, 0.9, type)
        if (type) push(fx, o.x, y, o.z, color, many(dt, 70)); else pull(fx, o.x, y, o.z, 3.6, color, many(dt, 90)); fx.hold(i, o.x, 1.8, o.z, 9, color.map((v) => v * 1.8))
      }
      // The pair gathers between her hands, then goes.
      if (p.move === 'purple' && p.mt > 0.5 && p.hit === 0) {
        const k = smooth(0.5, 0.72, p.mt), s = (p.great ? 1.9 : 1.3) * k * (1 + 0.06 * Math.sin(t * 70)), x = p.x + Math.sin(p.a) * 1.6, z = p.z + Math.cos(p.a) * 1.6
        ball.put(2, x, 1.4, z, s * 1.5, 1, 0.3); push(fx, x, 1.4, z, VIOLA, many(dt, 220 * k), 6); fx.hold(2, x, 1.6, z, 11, VIOLA.map((v) => v * 1.6 * k)); if (Math.random() < dt * 40) fx.bolt([x, 1.4, z], [x + rand(3, -3), rand(2.4, 0.05), z + rand(3, -3)], { width: 0.2, life: 0.14, forks: 1, violet: 1 })
      }
      if (V) {
        const y = 0.5 + V.half * 0.52
        ball.put(2, V.x, y, V.z, V.half * 2.35, 1, 0.3); push(fx, V.x, y, V.z, VIOLA, many(dt, 130), 11); fx.hold(2, V.x, 2.4, V.z, 8 + V.half * 1.5, VIOLA.map((v) => v * 1.5)); hot = Math.max(hot, 0.8)
        if (Math.random() < dt * 26) { const a = rand(TAU), r = V.half * rand(1.7, 1); fx.bolt([V.x, y, V.z], [V.x + Math.sin(a) * r, 0.05, V.z + Math.cos(a) * r], { width: 0.2, life: 0.16, forks: 2, violet: 1 }) }
      }
      if (!W && !B && !g.lapis && p.who === 'mage' && p.move !== 'void') U.uGlow.value[3].multiplyScalar(Math.exp(-dt * 9))
      if (!V && !g.red && !g.ruby && p.who === 'mage' && p.move !== 'purple') U.uGlow.value[2].multiplyScalar(Math.exp(-dt * 7))
      track.update(dt, V)
      // The space round her shows only while somebody is trying to cross it.
      const near = p.who === 'mage' && p.power > 0 && !p.dead && !Z && g.mobs.some((m) => !m.prop && m.state !== 'die' && m.state !== 'rise' && Math.hypot(m.x - p.x, m.z - p.z) < LIMIT.reach + 0.5)
      fold += ((near ? 1 : 0) - fold) * (1 - Math.exp(-dt * 5)); if (fold > 0.02) ground.put(2, p.x, p.z, LIMIT.reach, fold * (0.45 + 0.55 * p.power / 100))
      if (ward) { ward.t += dt; const u = ward.t / ward.life; if (u >= 1) ward = null; else ball.put(3, p.x, 1.1, p.z, ward.size, 1 - u, 0, ward.a) }
      ball.done(); ground.done()

      if (Z) { gone = 0; wide += (1 - wide) * (1 - Math.exp(-dt * 6)); if (!eye.on) { eye.on = true; for (const m of [floor, wall]) { m.position.x = Z.x; m.position.z = Z.z } floor.material.uniforms.uMid.value.set(Z.x, Z.z); eye.position.set(Z.x, 2.7, Z.z - 7.6); eye.rotation.x = -0.75 } } else { eye.on = false; gone = Math.min(1, gone + dt * 1.5) }
      floor.visible = wall.visible = gone < 1; eye.visible = gone < 0.7
      if (gone >= 1) { wide = 0; return }
      const end = 1 - gone; hot *= Math.exp(-dt * 3)
      floor.scale.setScalar(Math.max(0.01, R * wide)); wall.scale.set(Math.max(0.01, R * wide), 9.5 * wide, Math.max(0.01, R * wide)); eye.scale.setScalar(Math.max(0.01, 4.9 * wide * (0.55 + 0.45 * end)))
      for (const m of [floor, wall]) { m.material.uniforms.uGrow.value = clamp(wide * 1.3); m.material.uniforms.uGone.value = Z ? 0 : gone }
      // In the last two seconds the light of it gutters.
      eye.material.uniforms.uGrow.value = clamp(wide * 1.2) * (1 - gone / 0.7) * (Z && p.awake < 2 ? 0.8 + 0.2 * Math.sin(t * 22) : 1); eye.material.uniforms.uHot.value = hot
      U.uLake.value.set(floor.position.x, floor.position.z, Math.max(0.01, R * wide), clamp(wide * 1.4) * end) // the grass goes under
      if (Z && Math.random() < dt * 30) { const a = rand(TAU), r = R * Math.sqrt(Math.random()); fx.spark(Z.x + Math.sin(a) * r, 0.1, Z.z + Math.cos(a) * r, 0, rand(1.4, 0.4), 0, 2, [0.5, 0.75, 1.5], -0.1) }
    },
  }
}
