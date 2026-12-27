import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { U } from './shared.js'

export function createPost(renderer, scene, camera) {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }))
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.36, 0.5, 1.0)
  const grade = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2() }, uTime: U.uTime, uEclipse: U.uEclipse, uNoise: U.uNoise, uSplit: { value: 0 }, uInk: { value: 0 }, uHurt: { value: 0 }, uPunch: { value: 0 }, uBrush: { value: 1 }, uCool: { value: 0 }, uGrey: { value: 0 }, uNight: { value: new THREE.Color(1, 1, 1) }, uDawn: { value: 0 }, uCut: { value: new THREE.Vector4(0, 1, 0, 0) }, uAspect: U.uAspect },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse,uNoise; uniform vec2 uTexel; uniform float uTime,uEclipse,uSplit,uInk,uHurt,uPunch,uBrush,uGrey,uCool,uDawn,uAspect; uniform vec3 uNight; uniform vec4 uCut; varying vec2 v;
      vec3 S(vec2 u){ return min(texture2D(tDiffuse,u).rgb,vec3(6.)); }
      // Smallest-variance corner of a 5x5 window: flat dabs of colour with clean edges, like gouache.
      vec3 dab(vec2 u){ vec3 best=S(u); float low=1e9; for(int q=0;q<4;q++){ vec2 s=vec2(q==1||q==3?1.:-1.,q>1?1.:-1.)*uTexel*1.15; vec3 m=vec3(0.),k=vec3(0.); for(int i=0;i<3;i++)for(int j=0;j<3;j++){ vec3 c=S(u+vec2(float(i),float(j))*s); m+=c; k+=c*c; } m/=9.; k=abs(k/9.-m*m); float d=k.r+k.g+k.b; if(d<low){ low=d; best=m; } } return best; }
      vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 c=v-.5; float r2=dot(c,c); vec2 u=v-c*uPunch*.05*(1.-r2*2.);
        // One cut through the whole picture: the halves slide apart along it. uCut: normal, distance, how far open.
        float gap=9.; if(uCut.w>.001){ gap=dot(c*vec2(uAspect,1.),uCut.xy)-uCut.z; u+=sign(gap)*vec2(-uCut.y/uAspect,uCut.x)*.035*uCut.w; } vec3 x=uBrush>.5?mix(S(u),dab(u),.72):S(u);
        vec2 s=c*(r2*.012+uSplit*.012); x.r=mix(x.r,S(u+s).r,.85); x.b=mix(x.b,S(u-s).b,.85);
        float l=dot(x,vec3(.3,.55,.15)); x=mix(x,mix(vec3(l)*mix(vec3(1.05,.5,.62),vec3(.5,.7,1.15),uCool),x*mix(vec3(1.35,.42,.5),vec3(.55,.8,1.4),uCool),.55),uEclipse*.85); x=mix(vec3(l),x,1.12-uGrey*.95);
        if(uCut.w>.001){ float d=abs(gap), w=.0035+.006*uCut.w; x*=1.-.5*uCut.w; x=mix(x,vec3(.9,.03,.02),exp(-d*60.)*uCut.w*.8); x=mix(x,vec3(3.),smoothstep(w,w*.4,d)*min(1.,uCut.w*4.)); }
        x*=mix(uNight,vec3(1.),uDawn); { float up=smoothstep(-.1,1.1,v.y); x=mix(x,(vec3(l)*.45+x*.75)*mix(vec3(2.1,1.35,.72),vec3(3.6,2.1,.9),up)+vec3(.06,.03,.008)*(.4+up),uDawn*.8); }
        x+=vec3(.004,.002,.011)*(1.-smoothstep(0.,.25,l)); { float m=max(x.r,max(x.g,x.b)); x*=m>.7?(.7+.55*(1.-exp(-(m-.7)*.75)))/m:1.; } x=film(x*1.3); x=mix(x,x*x*(3.-2.*x),.5);
        x*=mix(vec3(1.),vec3(.5,.45,.68),smoothstep(.12,.55,r2*1.25)); x=mix(x,vec3(.22,.0,.015),smoothstep(.12,.5,r2)*uHurt*.45);
        float ink=smoothstep(.33,.37,dot(x,vec3(.33))+(texture2D(uNoise,v*vec2(1.6,.9)).g-.5)*.05); x=mix(x,mix(mix(vec3(.045,.0,.008),vec3(.004,.008,.05),uCool),mix(vec3(.93,.86,.78),vec3(.84,.91,.98),uCool),ink),uInk);
        x=pow(x,vec3(1./2.2)); x+=(texture2D(uNoise,v*vec2(3.1,1.9)+fract(uTime*vec2(7.1,3.7))).a-.5)*.022; gl_FragColor=vec4(x,1.); }`,
  }))
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(grade)
  return { composer, bloom, u: grade.uniforms, light: false,
    lighten() { this.light = true; this.u.uBrush.value = 0; for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.samples = 0; t.dispose() } },
    size(w, h, ratio) { composer.setPixelRatio(ratio); composer.setSize(w, h); bloom.setSize(w * ratio / 2, h * ratio / 2); this.u.uTexel.value.set(1 / (w * ratio), 1 / (h * ratio)) } }
}
