import * as THREE from 'three'
import { TAU, U, COMMON, uniforms, canvasTexture, rand, clamp, smooth } from './shared.js'
import { omen, alive, FIRE, SOFT, SOULS } from './combat.js'
import { createMagic } from './magic.js'
import { createBolts } from './bolt.js'
import { createShade, PEARL, ROSE } from './shade.js'
import { createShrine } from './shrine.js'
import { createSummons } from './summons.js'
import { createLimit, LAPIS, RUBY, VIOLA } from './limit.js'
import { createProps, HAPPEN } from './props.js'
import { BEGIN, LAND, AFTER, during, nth, polar, rubble, dust, AURA, GOLD, ICE, RED as BLOOD, EMBER, CRIMSON, MOONLIT } from './arts.js'
import { createDrake, SUNLIT } from './drake.js'

// Colours are premultiplied: alpha 0 adds light, alpha 1 covers like paint.
const PAINTED = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }

// Ring buffer of instances: the CPU writes a birth certificate, the shader does the rest.
function pool(base, attrs, cap, material, order) {
  const g = new THREE.InstancedBufferGeometry().copy(base), A = {}
  for (const [n, s] of Object.entries(attrs)) { A[n] = new THREE.InstancedBufferAttribute(new Float32Array(cap * s).fill(-99), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, A[n]) }
  g.instanceCount = cap
  const mesh = new THREE.Mesh(g, material)
  mesh.frustumCulled = false; mesh.renderOrder = order
  let next = 0
  return { mesh, put(values) { const i = next++ % cap; for (const n in values) { A[n].array.set(values[n], i * attrs[n]); A[n].needsUpdate = true } }, clear() { for (const n in A) { A[n].array.fill(-99); A[n].needsUpdate = true } } }
}

// ---------- sprites: billboards (0-9), ground decals (10-29), standing flames and pillars (30-39) ----------
export const KIND = { glow: 0, smoke: 1, splash: 2, sun: 3, cut: 4, shard: 5, ring: 10, crack: 11, rune: 12, portal: 13, burst: 14, warn: 15, pillar: 30, flame: 31,
  // Marks that belong to one fighter only. Knight: rend, scar, sigil, blaze. The mage's are in limit.js, the swordsman's in
  // shade.js. drum: the giant's and the general's.
  rend: 8, drum: 17, scar: 20, sigil: 21, blaze: 23 }
const spriteShader = () => new THREE.ShaderMaterial({
  ...PAINTED, uniforms: uniforms(),
  vertexShader: COMMON + /* glsl */`
    attribute vec4 iA,iB,iC,iD; varying vec2 v; varying float t,k,seed; varying vec3 col; varying vec3 w;
    void main(){
      t=(uTime-iA.w)/iB.x; k=iB.w; seed=iC.w; col=iC.rgb; v=position.xy; w=iA.xyz;
      if(t<0.||t>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
      float s=iB.y*(1.+iD.w*(1.-exp(-3.5*t))), c=cos(iB.z), n=sin(iB.z), age=uTime-iA.w;
      vec3 o=iA.xyz+iD.xyz*(1.-exp(-2.5*age))/2.5; vec2 q=mat2(c,n,-n,c)*position.xy;
      if(k<9.5){ vec4 p=viewMatrix*vec4(o,1.); p.xy+=q*s; p.xyz+=normalize(-p.xyz)*min(1.2,s*.5); gl_Position=projectionMatrix*p; }
      else if(k<29.5){ w=o+vec3(q.x,0.,q.y)*s; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }
      else { vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); float wide=k<30.5?.2:.5; w=o+r*position.x*s*wide+vec3(0.,(position.y*.5+.5)*s,0.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }
    }`,
  fragmentShader: COMMON + /* glsl */`
    varying vec2 v; varying float t,k,seed; varying vec3 col; varying vec3 w;
    #define N(p) textureLod(uNoise,p,0.) // no mip guess: with it the card would compute every kind for every pixel
    #define LINE(x,e) smoothstep(e,e*.25,abs(r-(x)))
    float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a, q=p-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
    float h1(float n){ return fract(sin(n*91.7+seed*37.)*437.585); }
    void main(){
      float r=length(v), a=atan(v.y,v.x)/6.2832, out1=1.-t; vec4 c=vec4(0.);
      if(k<.5){ float g=exp(-r*r*7.)*1.2+exp(-r*3.)*.5; c=vec4(col*g*smoothstep(1.,.6,r)*out1*out1*.5,0.); }
      else if(k<1.5){ float n=N(v*.28+seed+t*.06).r*.65+N(v*.7-seed+t*.1).r*.35; float m=smoothstep(.28+t*.42,.62+t*.35,n*(1.15-r*r)); m*=smoothstep(1.,.65,r)*smoothstep(0.,.08,t); vec3 lit=col*(.45+1.1*N(v*.4+seed+.1).r)+fxLight(w,vec3(0.,1.,0.))*.04; c=vec4(lit*m,m)*.8*out1; }
      else if(k<2.5){ // paint thrown outward
        float q=N(vec2(seed,a*3.)).g*.6+N(vec2(seed*3.+.3,a*7.)).a*.4, len=.02+(.25+q*.95)*(1.-pow(1.-min(1.,t*3.2),3.)); float inner=smoothstep(.12,1.,t)*.95*len;
        float s=smoothstep(len,len*.72,r)*smoothstep(inner,inner+.12,r+.02)*smoothstep(.42,.56,q+.12*(1.-r)); float core=smoothstep(.45,.0,r)*smoothstep(.35,.0,t);
        c=vec4(mix(col*.8,vec3(1.1),.3*(1.-t))*s*(1.15-t*.6)+col*core*.5,s*.85); }
      else if(k<3.5){ // black sun
        float grow=smoothstep(0.,.14,t)*smoothstep(1.,.93,t), R=.42*grow, e=r-R; float f=N(vec2(a*2.,r*.5-uTime*.22)).g*.7+N(vec2(a*3.+.2,r*.9-uTime*.35)).r*.5;
        float corona=smoothstep(1.,.62,r)*exp(-max(0.,e)*7.)*smoothstep(-.02,.02,e)*(.5+1.6*f*f)*grow; float rays=pow(N(vec2(a*2.+uTime*.006,.3)).g,3.)*exp(-max(0.,e)*2.6)*2.4*step(0.,e)*grow*smoothstep(1.,.7,r);
        float disc=smoothstep(.012,-.012,e)*step(.01,grow); c=vec4(col*(corona*2.6+rays)+vec3(1.,.8,.7)*exp(-abs(e)*70.)*grow*1.8,disc); c.rgb*=mix(1.,.0,smoothstep(.0,-.03,e)); }
      else if(k<4.5){ // one line through the body
        float x=v.x/(1.05-.3*t), y=v.y*21./(max(0.,1.-abs(x))+.004)/(1.-t*.8); float s=smoothstep(1.,.25,abs(y))*step(abs(x),1.)*smoothstep(t*.9-.1,t*.9+.1,N(vec2(v.x*.5+seed,v.y*3.)).g+.18); c=vec4(mix(col*1.2,vec3(1.35),smoothstep(.5,.0,abs(y)))*s,s*.3); }
      else if(k<5.5){ vec2 q=vec2(abs(v.x)*3.4+abs(v.y),v.y); float s=smoothstep(1.,.9,q.x); c=vec4(col*(.5+v.x*2.+.6*v.y)*s*out1*2.,s*out1); }
      else if(k<9.5){ // torn open by fire: a bent gash, white inside, embers at the lips
        float x=v.x, y=v.y-.22*(1.-x*x)+.11, n=N(vec2(x*.7+seed,y*1.4-uTime*.6)).g; float wd=.2*(1.-x*x)*(1.-t*.55), e=abs(y+(n-.5)*.16)/max(wd,.004); float b=smoothstep(1.,.75,e)*step(abs(x),1.)*smoothstep(t*1.2-.25,t*1.2,1.-abs(x)*.7); c=vec4(mix(mix(vec3(.5,.03,.01),col*1.2,smoothstep(1.,.55,e)),vec3(1.5,1.25,.8),smoothstep(.5,.1,e)*(1.-t))*b+col*exp(-e*1.4)*.25*step(abs(x),1.)*out1,b*.7)*smoothstep(1.,.7,t); }
      else if(k<10.5){ // shock ring, brushed
        float R=.96*(1.-pow(1.-t,3.)), wd=.17*out1+.02, e=(r-R)/wd; float n=N(vec2(a*4.+seed,r*.5)).g; float s=smoothstep(-1.,-.05,e)*smoothstep(.08,.0,e); s*=smoothstep(t*.8-.05,t*.8+.25,n+.25*s); c=vec4(col*s*(.55+.9*smoothstep(-.25,0.,e))*out1,s*.5*out1); }
      else if(k<11.5){ // split earth
        vec2 p=v*4.6+seed*9.+(N(v*.6+seed).rg-.5)*1.1, ip=floor(p); float f1=9., f2=9.; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ vec2 g=ip+vec2(float(i),float(j)); vec2 o=fract(sin(vec2(dot(g,vec2(127.1,311.7)),dot(g,vec2(269.5,183.3))))*43758.5); float d=length(g+o-p); if(d<f1){ f2=f1; f1=d; } else if(d<f2) f2=d; }
        float reach=smoothstep(1.,.3,r+(N(v*.35+seed).r-.5)*.9), open=smoothstep(0.,.05,t), wide=mix(.015,.13,reach*reach); float line=smoothstep(wide,wide*.25,f2-f1)*reach*open; float hot=line*exp(-t*3.4)*(1.+.4*sin(uTime*9.+r*12.)); float scorch=reach*smoothstep(1.,.6,t); c=vec4(col*hot*2.2+col*exp(-r*4.)*exp(-t*12.)*.12,scorch*(.42+.55*line)); }
      else if(k<12.5){ // rune circle
        float sp=uTime*.35+seed, A=a+sp*.16, B=a-sp*.1, fade=smoothstep(0.,.06,t)*smoothstep(1.,.88,t); float g=0.;
        g+=exp(-abs(r-.93)*90.)+.7*exp(-abs(r-.88)*140.)+.8*exp(-abs(r-.6)*110.)+.5*exp(-abs(r-.34)*110.);
        vec2 cell=vec2(fract(A*24.),(r-.665)/.17); float id=floor(A*24.); if(cell.y>0.&&cell.y<1.){ vec2 q=(cell-.5)*vec2(1.25,1.1); float ln=9.; for(int i=0;i<4;i++){ vec4 h=floor(fract(sin(vec4(1.,2.,3.,4.)*(id*3.7+float(i)*9.1+1.3))*431.7)*3.)-1.; vec2 a0=h.xy*vec2(.3,.4), b0=(i==0?vec2(h.x,-h.y+step(abs(h.y),.1)):h.zw)*vec2(.3,.4), ba=b0-a0, pa=q-a0; ln=min(ln,length(pa-ba*clamp(dot(pa,ba)/(dot(ba,ba)+1e-4),0.,1.))); } g+=smoothstep(.075,.03,ln)*1.1; }
        vec2 z=r*vec2(cos(B*6.2832),sin(B*6.2832)); for(int i=0;i<7;i++){ float o=float(i)*.8976; g+=exp(-abs(dot(z,vec2(cos(o),sin(o)))-.134)*130.)*step(r,.6)*.65; }
        g+=.16*exp(-pow((r-.75)*4.,2.)); g*=.55+.75*N(v*.35+uTime*.03).r; g=min(g,1.4); c=vec4(col*g*.85,min(g,1.)*.25)*fade*smoothstep(1.,.97,r); }
      else if(k<13.5){ float n=N(vec2(a*2.+r*.9-uTime*.25,r*.5-uTime*.12)).g; float s=smoothstep(1.,.72,r+n*.28)*smoothstep(0.,.18,t)*smoothstep(1.,.6,t); float rim=smoothstep(.35,.9,r+n*.15); c=vec4(mix(vec3(.004,0.,.012),col*(.4+1.5*n),rim)*s,s*.92); }
      else if(k<14.5){ // sunburst of brushed blades on the ground
        float A=a*17.+seed, id=floor(A), h=fract(sin(id*91.7+seed)*437.5), x=abs(fract(A)-.5)*2.; float len=.02+(.43+.55*h)*(1.-pow(1.-min(1.,t*2.6),4.)); float s=smoothstep(1.,.65,x/max(.05,1.-r/len*.86))*step(r,len); s*=smoothstep(t*1.1-.1,t*1.1+.12,N(vec2(r*.45+h,a*4.)).g+.12); c=vec4(mix(col*mix(vec3(.85),vec3(.95,.45,.3),r),vec3(1.3,1.15,.85),.55*(1.-t)*(1.-r))*s*(1.-t*.5),s*.7*(1.-t*.4)); c.rgb+=col*exp(-r*r*7.)*.7*pow(out1,4.); }
      else if(k<15.5){ // a blow is coming: the rim is the true reach, the fill is the time left
        float rim=smoothstep(.9,.95,r)*smoothstep(1.,.975,r), fill=smoothstep(t,t-.04,r)*(.16+.3*smoothstep(t-.35,t,r)), n=.7+.6*N(v*.5+seed).g; float a0=(rim*.95+fill*n)*smoothstep(0.,.08,t); c=vec4(col*a0,a0*.6); }
      else if(k<17.5){ // the face of a Dong Son drum, drawn from its star outward
        float A=a+uTime*.014, grow=smoothstep(0.,.14,t)*1.15, fade=smoothstep(1.,.8,t), sx=abs(fract(A*14.)-.5)*2., g=smoothstep(.012,-.012,r-mix(.1,.3,pow(1.-sx,1.7)))*.9; g+=LINE(.335,.01)+LINE(.475,.008)+LINE(.5,.008)+LINE(.79,.008)+LINE(.82,.01)+LINE(.965,.016)*1.3;
        vec2 q=vec2((fract(A*22.)-.5)*.2856*r,r-.405); float d=length(q); g+=smoothstep(.009,.003,abs(d-.034))+smoothstep(.014,.007,d);
        q=vec2((fract(A*8.+.5)-.5)*.7854*r,r-.645); float bird=smoothstep(.008,-.004,length(q*vec2(1.,2.3))-.078);
        bird=max(bird,smoothstep(.02,.011,seg(q,vec2(.05,.006),vec2(.118,.034)))); bird=max(bird,smoothstep(.027,.02,length(q-vec2(.122,.036)))-smoothstep(.009,.004,length(q-vec2(.125,.04)))); bird=max(bird,smoothstep(.016,.009,seg(q,vec2(.13,.034),vec2(.235,.014))+max(0.,q.x-.13)*.1)); bird=max(bird,smoothstep(.013,.006,seg(q,vec2(.115,.05),vec2(.045,.092))+max(0.,.115-q.x)*.06));
        vec2 z=q-vec2(-.005,.01); float up=z.y/.125, dn=-(z.y+.015)/.075; bird=max(bird,step(0.,up)*step(up,1.)*smoothstep(.006,-.004,abs(z.x+.085*up)-.05*(1.-up*.8))*(.35+.65*step(.4,fract((z.x+.085*up)*60.)))); bird=max(bird,step(0.,dn)*step(dn,1.)*smoothstep(.006,-.004,abs(z.x+.075*dn)-.036*(1.-dn*.8))*(.35+.65*step(.4,fract((z.x+.075*dn)*60.))));
        float tl=(-.06-q.x)/.14; bird=max(bird,step(0.,tl)*step(tl,1.)*smoothstep(.004,-.004,abs(q.y)-.012-.034*tl)*(.3+.7*step(.35,fract(q.y/(.024+.068*tl)*4.)))); g+=bird*.95;
        if(r>.84&&r<.95) g+=smoothstep(.12,-.05,abs(fract(A*52.)-.5)*2.-(1.-(r-.84)/.11));
        float beat=exp(-pow((r-fract(uTime*1.7)*1.2)*7.,2.)), seen=smoothstep(grow,grow-.08,r)*fade*smoothstep(1.,.985,r); g=min(g,1.4)*(.6+.6*N(v*.4+seed).r); c=vec4(col*g*(.3+.75*beat+.9*exp(-t*9.)),min(g,1.)*.35+.3)*seen; }
      else if(k<20.5){ // a cut left smouldering in the earth, bent like the swing that made it
        float b=atan(v.x,v.y), n=N(vec2(b*.6+seed,r*2.)).g, m=N(v*1.5+seed).r, w=.085*(1.-pow(abs(b)/1.45,2.)); float e=abs(r-.8+(n-.5)*.07)/max(w,.002), on=step(abs(b),1.45)*smoothstep(t*14.-.4,t*14.+.05,1.45-b)*0.+step(abs(b),1.45); float deep=smoothstep(1.,.5,e+(m-.5)*.6)*on, core=smoothstep(.55,.1,e+(m-.5)*.5)*on; float heat=exp(-t*2.6)*(.75+.35*sin(uTime*7.+b*11.+m*8.)); c=vec4(mix(col,vec3(1.5,1.2,.6),core*heat)*core*heat*2.+col*exp(-e*.9)*on*heat*.22,deep*.78*smoothstep(1.,.65,t)); }
      else if(k<21.5){ // eclipse sigil: sixteen daggers round a bitten disc
        float A=a+uTime*.03, sp=smoothstep(0.,.08,t)*smoothstep(1.,.86,t), id=floor(A*16.), x=(fract(A*16.)-.5)*.3927*r, big=mod(id,2.); float top=mix(.76,.9,big), y=(r-.5)/(top-.5); float g=smoothstep(.006,-.006,abs(x)-.03*(1.-y)*smoothstep(0.,.12,y)*mix(.8,1.25,big))*step(0.,y)*step(y,1.); g+=smoothstep(.012,.004,abs(r-.56))*smoothstep(.07,.05,abs(x))*.6; g+=LINE(.45,.014)*1.1+LINE(.48,.006)+LINE(.95,.012)+.5*LINE(.915,.005);
        float bite=smoothstep(.005,-.005,r-.39)*smoothstep(-.01,.01,length(v-vec2(.13,.07))-.33); g+=bite*(.55+.6*N(v*.8-uTime*.05).g); g*=.6+.7*N(vec2(a*3.,r-uTime*.35)).g; c=vec4(col*g*.8+col*exp(-pow((r-.45)*9.,2.))*.12,min(g,1.)*.35+smoothstep(.96,.9,r)*.3)*sp; }
      else if(k<23.5){ // ring of fire, tongues licking back
        float R=.93*(1.-pow(1.-t,2.6)), e=R-r, n=N(vec2(a*5.+seed,r*1.1-t*1.4)).r*.65+N(vec2(a*11.-seed,r*2.4-t*2.2)).r*.35; float back=.34*out1+.05, x=clamp(e/back,0.,1.); float f=smoothstep(x*.85+.1,x*.85+.24,n)*smoothstep(-.015,.01,e)*step(e,back); vec3 z=mix(mix(vec3(.35,.02,.01),col,smoothstep(1.,.45,x)),vec3(1.5,1.25,.7),smoothstep(.28,.0,x)); c=vec4(z*f*(1.25-t*.5),f*.6)*smoothstep(1.,.7,t); }
      else if(k<30.5){ // pillar of light
        float x=abs(v.x), y=v.y*.5+.5, n=N(vec2(v.y*.35-uTime*1.3+seed,v.x*.35+seed)).g; float wd=smoothstep(0.,.08,t)*pow(out1,.7)*(.75+.35*n)*mix(1.,.55,y); float body=smoothstep(wd,wd*.3,x)*smoothstep(1.,.7,x), core=smoothstep(wd*.4,0.,x); float up=smoothstep(1.,.35,y)*smoothstep(.04*x*x,.04*x*x+.07,y); c=vec4((col*body*(.35+.7*n)+vec3(.5,.45,.4)*core*core)*up,body*.5*up); }
      else { // flame, licked by noise
        float y=v.y*.5+.5; float f=uTime*(1.1+.4*seed)+seed*17.; float bend=(N(vec2(seed+f*.09,y*.35-f*.35)).r-.5)*.9*y; float x=abs(v.x+bend); float n=N(vec2(v.x*.3+seed,y*.42-f*.62)).r*.7+N(vec2(v.x*.7-seed,y*.9-f*1.1)).r*.4; float grow=smoothstep(0.,.1,t)*smoothstep(1.,.7,t);
        float body=n*1.2+.36-y*1.05/max(grow,.05)-x*(1.05+y*.4)-pow(1.-y,5.)*x*1.6; float o=smoothstep(.02,.1,body), m=smoothstep(.16,.24,body), i=smoothstep(.36,.46,body); c=vec4(mix(mix(col*.5,col*1.15,m),vec3(1.5,1.1,.5),i)*o,o*.45)*grow*.8; c*=smoothstep(0.,.16,y); }
      if(!(max(c.a,max(c.r,max(c.g,c.b)))>.003)) discard; gl_FragColor=clamp(c,0.,3.);
    }`,
})

// ---------- sparks: streaks that fly, fall and bounce once in the shader ----------
const sparkShader = () => new THREE.ShaderMaterial({
  ...PAINTED, blending: THREE.AdditiveBlending, uniforms: uniforms(),
  vertexShader: COMMON + /* glsl */`
    attribute vec4 iA,iB,iC; varying vec3 c; varying vec2 v;
    vec3 at(float t){ float d=2.2; vec3 p=iA.xyz+iB.xyz*(1.-exp(-d*t))/d; p.y-=iC.w<0.?-abs(iC.w)*t*t:iC.w*t*t; if(p.y<.05) p.y=.05+abs(p.y-.05)*.25; p.xz+=(texture2D(uNoise,iA.xz*.1+t*.2).rg-.5)*t*1.6; return p; }
    void main(){ float t=uTime-iA.w, k=t/iB.w; v=position.xy; if(k<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
      vec4 a=viewMatrix*vec4(at(t),1.), b=viewMatrix*vec4(at(max(0.,t-.028)),1.); vec2 d=a.xy-b.xy; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); float s=.036*(1.-k*k)*(1.+fract(iA.x*7.3)); vec4 p=mix(b,a,position.x*.5+.5); p.xy+=d*position.x*s+vec2(-d.y,d.x)*position.y*s; c=iC.rgb*(1.6-k)*(.7+.5*sin(uTime*40.+iA.x*90.)); gl_Position=projectionMatrix*p; }`,
  fragmentShader: 'varying vec3 c; varying vec2 v; void main(){ float r=1.-dot(v,v); if(r<0.) discard; gl_FragColor=vec4(c*r*r*1.6+vec3(r*r*r*.5),1.); }',
})

// ---------- crescents: one brush stroke of light per cut ----------
function arcGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 56, 6)
  g.translate(0.5, 0.5, 0)
  return g
}
const arcShader = () => new THREE.ShaderMaterial({
  ...PAINTED, uniforms: uniforms(),
  vertexShader: COMMON + /* glsl */`
    attribute vec4 iA,iB,iC,iD; varying vec2 v; varying float t,seed; varying vec3 col;
    void main(){ t=(uTime-iA.w)/iB.x; v=uv; col=iC.rgb; seed=iC.w; if(t<0.||t>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
      float ang=(uv.x-.5)*iB.z*sign(iD.w), fat=pow(max(0.,sin(3.1416*pow(uv.x,.8))),.7); float R=iB.y*(1.+.1*t); float r=mix(R*(1.-abs(iD.w)*fat),R,uv.y);
      vec3 p=vec3(sin(ang)*r,0.,cos(ang)*r); float ct=cos(iD.x),st=sin(iD.x); p=vec3(p.x*ct,p.x*st,p.z); float cp=cos(iD.y),sp=sin(iD.y); p=vec3(p.x,p.y*cp+p.z*sp,p.z*cp-p.y*sp); float cy=cos(iB.w),sy=sin(iB.w); p=vec3(p.x*cy+p.z*sy,p.y,-p.x*sy+p.z*cy);
      p+=iA.xyz+vec3(sy,0.,cy)*iD.z*(1.-exp(-4.*t)); p.y=max(p.y,.06); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
  fragmentShader: COMMON + /* glsl */`
    varying vec2 v; varying float t,seed; varying vec3 col;
    void main(){ float head=smoothstep(0.,.26,t)*1.12; if(v.x>head) discard; float lag=head-v.x;
      float n=texture2D(uNoise,vec2(v.x*.55+seed-t*.12,v.y*.42+seed)).g, m=texture2D(uNoise,vec2(v.x*1.7+seed,v.y*.9)).r;
      float wear=smoothstep(.18,1.,t)*1.05+lag*.12*t; float body=smoothstep(wear-.03,wear+.09,n*.72+m*.2+.16*v.y); float rag=smoothstep(0.,.16,v.y-(m-.35)*.34)*smoothstep(1.,.965,v.y+(n-.5)*.05);
      rag*=smoothstep(-.02,.1,v.y-.97*pow(1.-smoothstep(0.,.34,lag),1.6)*(1.-smoothstep(.25,.6,t))); float a=body*rag*smoothstep(0.,.05,v.x); float core=smoothstep(.42,.92,v.y+(n-.5)*.5)*(1.-smoothstep(.1,.75,t)); float ink=smoothstep(.34,.12,v.y+(m-.5)*.3);
      float brush=step(10.,seed); float gilt=step(col.b*2.,col.g); core*=mix(1.,smoothstep(.55,1.,v.y),gilt); vec3 c=mix(col*mix(.9,.35+.35*smoothstep(.3,.9,v.y),gilt),mix(vec3(1.35,1.38,1.5),vec3(1.7,1.15,.45),gilt),core*(1.-brush)*mix(1.,.55,gilt)); c=mix(c,vec3(.015,.008,.045),ink*.75*(1.-brush)); if(brush>.5){ float lip=smoothstep(.8,.93,v.y+(n-.5)*.12), hair=smoothstep(.66,.8,n)*smoothstep(.25,.6,v.y); c=mix(vec3(.008,.011,.015),col,lip*.95+hair*.3*(1.-lip))+vec3(.5,.55,.55)*smoothstep(.95,.985,v.y+(n-.5)*.05)*(1.-t); } float tip=exp(-lag*22.)*(1.-smoothstep(.2,.34,t)); c+=col*tip*1.2; float al=a*mix(.95,.5,t)*smoothstep(-.05,.62,v.y+(n-.5)*.35); if(al<.004) discard; gl_FragColor=vec4(c*al,al*mix(.8,.96,brush)); }`,
})

// ---------- damage numbers ----------
const GLYPH = '0123456789!'
const digits = () => canvasTexture(1408, 128, (x) => {
  x.font = 'italic 700 104px "Palatino Linotype", Palatino, Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'
  ;[...GLYPH].forEach((c, i) => { x.lineWidth = 15; x.strokeStyle = '#f00'; x.strokeText(c, i * 128 + 60, 68); x.fillStyle = '#ff0'; x.fillText(c, i * 128 + 60, 68) })
}, false)
const digitShader = () => new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false, uniforms: uniforms({ uMap: { value: digits() } }),
  vertexShader: COMMON + `attribute vec4 iA,iB,iC; varying vec2 v; varying float k; varying vec3 c; void main(){ k=(uTime-iA.w)/iB.x; if(k<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; } float pop=1.+1.1*exp(-k*22.); float s=iB.y*pop*clamp(uHeroDepth/17.,1.,1.5); vec4 p=viewMatrix*vec4(iA.xyz+vec3(iC.w*k,.0,0.),1.); p.y+=1.5*(1.-exp(-k*4.))-k*k*.7; p.xy+=(position.xy+vec2(iB.w*.5,0.))*s; c=iC.rgb; v=vec2((uv.x+iB.z)/11.,uv.y); gl_Position=projectionMatrix*p; }`,
  fragmentShader: 'uniform sampler2D uMap; varying vec2 v; varying float k; varying vec3 c; void main(){ vec4 t=texture2D(uMap,v); if(t.a<.02) discard; gl_FragColor=vec4(mix(vec3(.02,.005,.03),c,t.g),t.a*smoothstep(1.,.65,k)); }',
})

const now = () => U.uTime.value
export function createVfx(scene) {
  const quad = new THREE.PlaneGeometry(2, 2)
  const sprites = pool(quad, { iA: 4, iB: 4, iC: 4, iD: 4 }, 900, spriteShader(), 5)
  const decals = pool(quad, { iA: 4, iB: 4, iC: 4, iD: 4 }, 220, spriteShader(), 2)
  const sparks = pool(quad, { iA: 4, iB: 4, iC: 4 }, 5000, sparkShader(), 7)
  const arcs = pool(arcGeometry(), { iA: 4, iB: 4, iC: 4, iD: 4 }, 40, arcShader(), 6)
  const nums = pool(new THREE.PlaneGeometry(1, 1), { iA: 4, iB: 4, iC: 4 }, 900, digitShader(), 9)
  decals.mesh.material.polygonOffset = true; decals.mesh.material.polygonOffsetFactor = -2
  scene.add(sprites.mesh, decals.mesh, sparks.mesh, arcs.mesh, nums.mesh)

  // Golden shell of the slam and the red one of the eclipse.
  const domes = Array.from({ length: 3 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, TAU, 0, Math.PI / 2), new THREE.ShaderMaterial({ ...PAINTED, uniforms: uniforms({ uAge: { value: 1 }, uTint: { value: new THREE.Color() } }),
      vertexShader: 'varying vec3 n,e,o; void main(){ o=position; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
      fragmentShader: COMMON + 'uniform float uAge; uniform vec3 uTint; varying vec3 n,e,o; void main(){ float f=max(0.,1.-abs(dot(normalize(n),normalize(e)))); float a=atan(o.x+1e-5,o.z)/6.2832; float k=texture2D(uNoise,vec2(o.y*.5-uAge*.5,a*3.)).g; float s=smoothstep(uAge*1.05-.1,uAge*1.05+.12,k+.1)*(.16+pow(f,2.4)*.9); gl_FragColor=vec4(mix(uTint,vec3(1.2,1.05,.9),pow(f,5.)*.5)*s*(1.-uAge),s*.3*(1.-uAge))*.55; }' }))
    m.visible = false; m.renderOrder = 4; scene.add(m)
    return { m, t: 9, life: 1, size: 1 }
  })
  // Where the general's next blow will land. It follows him while he still turns and fills up until the blow.
  const doom = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...PAINTED, uniforms: uniforms({ uShape: { value: 0 }, uHalf: { value: 1 }, uNear: { value: 0 } }), polygonOffset: true, polygonOffsetFactor: -3,
    vertexShader: 'varying vec2 v; void main(){ v=vec2(position.x,position.z); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: COMMON + `uniform float uShape,uHalf,uNear; varying vec2 v; void main(){
      float r=length(v), e, far; if(uShape<.5){ e=1.-r; far=r; } else if(uShape<1.5){ float a=abs(atan(v.x,v.y+1e-5)); e=min((uHalf-a)*r,1.-r); far=r; } else { e=min(uHalf-abs(v.x),min(v.y,1.-v.y)); far=v.y; }
      if(e<0.) discard;
      float n=textureLod(uNoise,v*.9+uTime*.05,0.).r, g=textureLod(uNoise,v*vec2(1.3,2.)-uTime*.12,0.).g, rim=smoothstep(.035,.004,e)+.35*exp(-e*16.), body=smoothstep(uNear+.03,uNear-.02,far), front=smoothstep(.07,.0,abs(far-uNear));
      float last=smoothstep(.78,1.,uNear); vec3 hot=mix(vec3(.8,.06,.02),vec3(1.5,.55,.16),last*.8+.2*rim); float m=rim*(.6+.4*last)+body*(.05+.22*g*n+.14*last)+front*.3*step(far,1.);
      m*=smoothstep(0.,.12,uNear); gl_FragColor=vec4(hot*m,m*.35); }`,
  }))
  doom.renderOrder = 3; doom.visible = false; scene.add(doom)

  const lights = Array.from({ length: 4 }, () => ({ t: 9, life: 1, power: 0 }))
  let shock = 0
  const magic = createMagic(scene), { bolt } = createBolts(scene), shade = createShade(scene), shrine = createShrine(scene), summons = createSummons(scene), limit = createLimit(scene), props = createProps(scene), drake = createDrake(scene)
  const fx = {
    magic, bolt, shade, shrine, summons, limit, props, drake,
    // A new round starts on clean ground.
    clear() { for (const q of [sprites, decals, sparks, arcs, nums]) q.clear(); shade.clear(); shrine.clear(); summons.clear(); limit.clear(); drake.clear() },
    // A light somebody keeps burning: they call this every frame.
    hold(i, x, y, z, radius, color) { U.uLights.value[i].set(x, y, z, radius); U.uGlow.value[i].setRGB(...color); lights[i].color = null },
    sprite(kind, x, y, z, size, life, color, { rot = Math.random() * TAU, vel = [0, 0, 0], grow = 0, delay = 0 } = {}) {
      const target = KIND[kind] >= 10 && KIND[kind] < 30 ? decals : sprites
      target.put({ iA: [x, y, z, now() + delay], iB: [life, size, rot, KIND[kind]], iC: [...color, Math.random()], iD: [...vel, grow] })
    },
    spark(x, y, z, vx, vy, vz, life, color, gravity = 5, delay = 0) { sparks.put({ iA: [x, y, z, now() + delay], iB: [vx, vy, vz, life], iC: [...color, gravity] }) },
    arc(x, y, z, { yaw, radius, span, life, color, tilt = 0, pitch = 0, push = 0, dir = 1, fat = 0.5, age = 0, ink = false }) { arcs.put({ iA: [x, y, z, now() - age], iB: [life, radius, span, yaw], iC: [...color, Math.random() + (ink ? 10 : 0)], iD: [tilt, pitch, push, dir * fat] }) },
    light(i, x, y, z, radius, color, life) { const l = lights[i]; l.t = 0; l.life = life; U.uLights.value[i].set(x, y, z, radius); l.color = color },
    shock(x, z, power) { U.uShock.value[shock++ % 3].set(x, z, now(), power) },
    dome(x, z, size, life, color) { const d = domes.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b)); d.t = 0; d.life = life; d.size = size; d.m.position.set(x, 0, z); d.m.rotation.y = Math.random() * TAU; d.m.material.uniforms.uTint.value.set(...color) },
    number(m, n, crit, soft, warm) {
      const s = String(n) + (crit ? '!' : ''), size = crit ? 0.54 : soft ? 0.25 : 0.32, color = crit ? [1.7, 1.02, 0.28] : warm ? [1.35, 0.85, 0.45] : soft ? [0.95, 0.86, 0.72] : [1.05, 1.02, 1.1], x = m.x + rand(0.45, -0.45), z = m.z, y = 1.75 * m.scale + rand(0.4), drift = rand(0.9, -0.9)
      ;[...s].forEach((c, i) => nums.put({ iA: [x, y, z, now()], iB: [crit ? 0.95 : 0.7, size, GLYPH.indexOf(c), (i - (s.length - 1) / 2) * 1.02], iC: [...color, drift] }))
    },
    burstSparks(x, y, z, n, speed, color, { up = 0.6, life = 0.6, gravity = 5, dir = null, cone = 1 } = {}) {
      for (let i = 0; i < n; i++) { const a = dir === null ? rand(TAU) : dir + rand(cone, -cone), s = speed * rand(1.2, 0.25); fx.spark(x, y, z, Math.sin(a) * s, up * s * rand(1.3, 0.1), Math.cos(a) * s, life * rand(1.3, 0.5), color, gravity) }
    },
    update(dt, g, hero, head = [0, 4, 0]) {
      lights.forEach((l, i) => { l.t += dt; const k = clamp(1 - l.t / l.life); if (l.color) U.uGlow.value[i].setRGB(l.color[0] * k * k, l.color[1] * k * k, l.color[2] * k * k) })
      for (const d of domes) { d.t += dt; const k = clamp(d.t / d.life); d.m.visible = k < 1; d.m.scale.setScalar(d.size * (0.15 + 0.85 * (1 - (1 - k) ** 4))); d.m.material.uniforms.uAge.value = k }
      if (!lights[0].color) U.uGlow.value[0].setRGB(0, 0, 0)
      magic.update(dt, g, fx); shade.update(dt, g, fx); shrine.update(dt, g, fx); summons.update(dt, g, fx, head); limit.update(dt, g, fx, hero); props.update(dt, g, fx); drake.update(dt, g, fx, hero)
      const boss = g.mobs.find((m) => m.boss && alive(m)), w = boss && omen(boss)
      doom.visible = Boolean(w)
      if (w) {
        doom.position.set(w.x, 0.08, w.z); doom.rotation.y = w.a; doom.scale.set(w.reach, 1, w.reach)
        const q = doom.material.uniforms; q.uShape.value = { arc: 1, lane: 2 }[w.shape] ?? 0; q.uHalf.value = w.shape === 'lane' ? w.half / w.reach : w.half; q.uNear.value = w.near
      }
      if (boss?.bare && boss.state !== 'rise' && Math.random() < dt * 26) { const a = rand(TAU); fx.spark(boss.x + Math.sin(a) * rand(1.1), rand(3.8, 0.6), boss.z + Math.cos(a) * rand(1.1), rand(0.8, -0.8), rand(2.4, 0.8), rand(0.8, -0.8), 1.2, EMBER, -1) }
      if (boss?.act === 'charge' && boss.at > 0.7 && boss.at < 1.35) for (let i = 0; i < 2; i++) { fx.sprite('smoke', boss.x + rand(1, -1), 0.4, boss.z + rand(1, -1), rand(1.4, 0.8), rand(1, 0.6), [0.17, 0.12, 0.11], { grow: 1 }); fx.burstSparks(boss.x + Math.sin(boss.a) * 1.6, 0.3, boss.z + Math.cos(boss.a) * 1.6, 5, 8, EMBER, { up: 0.6 }) }
    },
  }
  return fx
}

// ---------- what each event looks like ----------
const COLOUR = { blue: LAPIS, burst: LAPIS, red: RUBY, purple: VIOLA, moon: LAPIS, ...Object.fromEntries(['fang1', 'fang2', 'fang3', 'fang', 'soar', 'dive', 'orbit', 'swords', 'maw1', 'maw2', 'maw3', 'swoop', 'gale', 'roar', 'ascend'].map((n) => [n, SUNLIT])) }
const DARK = new Set(['edge1', 'edge2', 'edge3', 'echo', 'late', 'thorns', 'ray', 'rain', 'pillar', 'zero'])
const BLOW = { knight: 'blaze', mage: 'ring', shade: 'ring', drake: 'blaze' }
const ACID = [0.5, 1.2, 0.12], VIOLET = [0.38, 0.1, 0.8]
let warned = []
export function play(fx, e, g, hero, view) {
  const p = g.player, f = [Math.sin(e.a ?? 0), Math.cos(e.a ?? 0)]
  fx.at = hero.tip
  const how = AFTER[e.type] ?? HAPPEN[e.type]
  if (how) return how(fx, e, { p, tip: hero.tip, palm: hero.palm, view })
  switch (e.type) {
    case 'rise': {
      const { m } = e
      fx.sprite('portal', m.x, 0.05, m.z, 1.25 * m.scale, 1.5, VIOLET)
      for (let i = 0; i < 8; i++) fx.spark(m.x + rand(0.6, -0.6), 0.1, m.z + rand(0.6, -0.6), rand(1, -1), rand(4, 1), rand(1, -1), 0.8, VIOLET, 2)
      break
    }
    // First light takes whoever is left: ash and sparks where they stood.
    case 'burn': if (nth('burn') < 40) { const { m } = e; for (let i = 0; i < 5; i++) fx.spark(m.x + rand(0.4, -0.4), rand(1.6, 0.2) * m.scale, m.z + rand(0.4, -0.4), rand(1, -1), rand(3.5, 1), rand(1, -1), 1.4, GOLD, -1, rand(0.7)); fx.sprite('smoke', m.x, 0.9 * m.scale, m.z, 0.9 * m.scale, 1.2, [0.05, 0.04, 0.045], { grow: 0.9, vel: [0, 2, 0], delay: rand(0.7) }) } break
    case 'dawn': case 'won': fx.sprite('ring', p.x, 0.07, p.z, 15, 1.3, GOLD); fx.burstSparks(p.x, 0.4, p.z, 120, 12, GOLD, { up: 0.8, life: 1.6, gravity: -0.5 }); fx.light(1, p.x, 3, p.z, 24, [2.6, 1.5, 0.6], 2.2); fx.shock(p.x, p.z, 1.6); view.shake(0.3); break
    case 'last': view.shake(0.45); break
    // The tomb opens and the general climbs out.
    case 'boss': {
      const { x, z } = e.m
      fx.sprite('portal', x, 0.06, z, 5.2, 3.2, [0.75, 0.22, 0.06]); fx.sprite('crack', x, 0.05, z, 7.5, 9, [1.7, 0.5, 0.09]); fx.sprite('drum', x, 0.07, z, 6, 2.8, [1.1, 0.5, 0.1]); fx.shock(x, z, 1.8); fx.light(1, x, 2, z, 16, [2.8, 1, 0.2], 2.6); view.shake(0.9)
      for (let i = 0; i < 10; i++) { const [a, b] = polar(x, z, rand(4.6, 2.4), (i / 10) * TAU); fx.sprite('pillar', a, 0, b, rand(6.5, 3.5), rand(1.3, 0.7), i % 3 ? EMBER : GOLD, { delay: 0.2 + i * 0.13 }) }
      rubble(fx, x, z, 30, 9, 1.6); dust(fx, x, z, 16, 7)
      break
    }
    case 'omen': if (e.act === 'charge' || e.act === 'pounce') fx.sprite('cut', e.m.x, 3.2, e.m.z, 3.4, 0.35, [1.6, 0.5, 0.12]); break
    case 'strike': {
      const { m, x, z, a, act, n } = e, h = [Math.sin(a), Math.cos(a)], red = m.bare ? [1.5, 0.42, 0.07] : [1.15, 0.7, 0.35]
      if (act === 'sweep' || (act === 'cuts' && n < 3)) { const d = act === 'cuts' && n === 2 ? -1 : 1; fx.arc(x, 1.5, z, { yaw: a, radius: 5.4, span: 3.3, life: 0.45, color: red, tilt: 0.12 * d, dir: d, fat: 0.42, push: 0.3 }); fx.sprite('scar', x, 0.05, z, 5.6, 2.4, EMBER, { rot: -a }); fx.shock(x + h[0] * 2, z + h[1] * 2, 0.8); view.shake(0.4) }
      else if (act === 'whirl') { fx.arc(x, 1.4, z, { yaw: a + n * 2.3, radius: 5, span: 5.6, life: 0.4, color: red, tilt: 0.06, dir: 1, fat: 0.36 }); fx.burstSparks(x, 0.4, z, 24, 10, EMBER, { up: 0.3 }); view.shake(0.25) }
      else if (act === 'charge') { fx.sprite('blaze', x, 0.07, z, 3.2, 0.5, EMBER); dust(fx, x, z, 7, 5); view.shake(0.4) }
      else if (act === 'cuts') { for (let i = 1; i < 6; i++) { fx.sprite('crack', x + h[0] * i * 1.35, 0.05, z + h[1] * i * 1.35, 1.9, 2.6, [1.9, 0.6, 0.1], { delay: i * 0.03 }); fx.sprite('pillar', x + h[0] * i * 1.4, 0, z + h[1] * i * 1.4, 4.2, 0.5, i % 2 ? EMBER : GOLD, { delay: i * 0.04 }) } rubble(fx, x + h[0] * 4, z + h[1] * 4, 16, 8, 1); dust(fx, x + h[0] * 4, z + h[1] * 4, 8, 6); fx.shock(x + h[0] * 4, z + h[1] * 4, 1.4); fx.light(1, x + h[0] * 4, 1.5, z + h[1] * 4, 11, [3, 1.1, 0.2], 0.5); view.shake(0.8); view.punch(0.3) }
      else { // both slams: the rim of the shield, and the leap
        const r = e.reach, big = act === 'pounce'
        fx.sprite('crack', x, 0.05, z, r * 1.35, 4, big ? [1.9, 0.6, 0.1] : [1.2, 0.5, 0.15]); fx.sprite(big ? 'blaze' : 'drum', x, 0.07, z, r + 0.6, big ? 0.7 : 1.3, big ? EMBER : [1.2, 0.6, 0.14]); fx.dome(x, z, r * 0.85, 0.4, EMBER); rubble(fx, x, z, 22, 10, 1.2); dust(fx, x, z, 12, 8); fx.burstSparks(x, 0.4, z, 90, 13, GOLD, { up: 0.7 }); fx.shock(x, z, 1.8); fx.light(1, x, 1.6, z, 13, [3, 1.2, 0.25], 0.7); view.shake(0.95); view.punch(0.4)
      }
      break
    }
    // His shield bursts.
    case 'bare': {
      const { m } = e, x = m.x + Math.sin(m.a) * 1.4, z = m.z + Math.cos(m.a) * 1.4
      fx.sprite('splash', x, 2.4, z, 4.2, 0.5, GOLD); fx.sprite('drum', m.x, 0.07, m.z, 7, 1.8, [1.4, 0.68, 0.15]); fx.sprite('blaze', m.x, 0.08, m.z, 8, 0.8, GOLD); fx.dome(m.x, m.z, 6, 0.5, EMBER); fx.burstSparks(x, 2.2, z, 220, 16, GOLD, { up: 0.7, life: 1.1 }); fx.shock(m.x, m.z, 2.2); fx.light(1, x, 2.4, z, 18, [3.4, 1.6, 0.4], 1); view.shake(1.1); view.punch(0.8); view.ink()
      for (let i = 0; i < 40; i++) { const a = m.a + rand(1.7, -1.7), s = rand(13, 4); fx.sprite('shard', x, rand(3, 1), z, rand(0.5, 0.14), rand(1.3, 0.6), i % 3 ? [0.62, 0.36, 0.13] : [0.2, 0.45, 0.36], { vel: [Math.sin(a) * s, rand(9, 1), Math.cos(a) * s] }) }
      break
    }
    case 'leap': { const { m } = e; for (let i = 0; i < 4; i++) fx.sprite('smoke', m.x + rand(0.4, -0.4), 0.25, m.z + rand(0.4, -0.4), rand(0.7, 0.4), rand(0.6, 0.35), [0.13, 0.11, 0.14], { grow: 1, vel: [-Math.sin(m.a) * 2, 0.4, -Math.cos(m.a) * 2] }); break }
    case 'orb': fx.sprite('glow', e.x, 1.4, e.z, 1.4, 0.3, ACID); fx.burstSparks(e.x, 1.3, e.z, 14, 5, ACID, { dir: e.a, cone: 0.7, up: 0.4, life: 0.5, gravity: 0 }); break
    case 'pop': fx.sprite('splash', e.x, 1.15, e.z, 1.2, 0.26, ACID); fx.burstSparks(e.x, 1.15, e.z, 26, 7, ACID, { up: 0.7, gravity: 2 }); if (e.cut) fx.sprite('cut', e.x, 1.15, e.z, 1.7, 0.22, [1, 1.3, 0.6]); break
    case 'block': {
      if (nth('block') > 3) break
      const { m } = e, x = m.x + Math.sin(m.a) * 0.75, z = m.z + Math.cos(m.a) * 0.75
      fx.burstSparks(x, 1.35, z, e.soft ? 4 : 16, 8, GOLD, { dir: m.a, cone: 1.1, up: 0.5, life: 0.4, gravity: 7 }); if (!e.soft) fx.sprite('cut', x, 1.35, z, 1.5, 0.18, [1.5, 1.05, 0.5])
      break
    }
    case 'boom': {
      const { x, z, r } = e
      fx.sprite('crack', x, 0.05, z, r * 1.1, 2.4, [1.3, 0.36, 0.07]); fx.sprite('blaze', x, 0.07, z, r + 0.6, 0.55, EMBER)
      if (nth('boom') > 2) { fx.burstSparks(x, 0.8, z, 20, 9, EMBER, { up: 0.7 }); break }
      fx.sprite('splash', x, 1, z, 2.6, 0.35, EMBER); fx.dome(x, z, r * 0.8, 0.35, EMBER); fx.burstSparks(x, 0.8, z, 70, 12, EMBER, { up: 0.7, life: 0.9 }); fx.shock(x, z, 1.1); fx.light(1, x, 1.5, z, 10, [3, 1.1, 0.2], 0.5); view.shake(0.45)
      for (let i = 0; i < 7; i++) { const a = rand(TAU), s = rand(7, 2); fx.sprite('smoke', x, 0.6, z, rand(1.4, 0.7), rand(1.3, 0.7), [0.13, 0.08, 0.08], { vel: [Math.sin(a) * s, rand(2.5, 0.5), Math.cos(a) * s], grow: 1.2 }); fx.sprite('shard', x, 0.8, z, rand(0.22, 0.09), rand(0.9, 0.5), [0.5, 0.3, 0.22], { vel: [Math.sin(a) * s * 1.6, rand(9, 3), Math.cos(a) * s * 1.6] }) }
      break
    }
    // Where several blows are due in the same place only the first is drawn in full, or the ground is nothing but red.
    case 'warn': {
      warned = warned.filter((w) => w.end > U.uTime.value)
      const again = warned.some((w) => Math.hypot(w.x - e.m.x, w.z - e.m.z) < 2.5); warned.push({ x: e.m.x, z: e.m.z, end: U.uTime.value + e.time })
      fx.sprite('warn', e.m.x, 0.06, e.m.z, e.reach, e.time, again ? [0.4, 0.03, 0.02] : [1.3, 0.1, 0.06]); break
    }
    case 'move': BEGIN[e.name]?.(fx, e, p, f, view); break
    case 'swing': {
      LAND[e.name]?.(fx, e, { f, tip: hero.tip, palm: hero.palm, view })
      break
    }
    // A glint on the claws just before they strike: the moment to slip away.
    case 'tell': fx.sprite('cut', e.m.x, 1.25 * e.m.scale, e.m.z, e.m.big ? 2.2 : 1.1, 0.24, [1.5, 0.18, 0.08], { delay: Math.max(0, e.time - 0.26) }); break
    case 'break': {
      const { m } = e
      fx.sprite('splash', m.x, 1.3 * m.scale, m.z, 1.8, 0.28, GOLD); fx.sprite(BLOW[p.who], m.x, 0.07, m.z, 3.2, 0.5, p.who === 'mage' ? MOONLIT : p.who === 'shade' ? PEARL : GOLD); fx.burstSparks(m.x, 1.4 * m.scale, m.z, 40, 11, GOLD, { up: 0.6 }); view.shake(0.4)
      break
    }
    case 'perfect': {
      const c = { mage: MOONLIT, shade: PEARL, drake: SUNLIT }[e.who] ?? GOLD
      fx.sprite(BLOW[e.who], e.x, 0.07, e.z, 5, 0.75, c); fx.sprite('cut', e.x, 1.2, e.z, 3.4, 0.35, c); fx.shock(e.x, e.z, 1.1); fx.burstSparks(e.x, 1, e.z, 50, 9, c, { up: 0.5, gravity: 1 }); view.punch(0.6)
      if (e.who === 'mage') { fx.dome(e.x, e.z, 6.5, 0.5, [0.1, 0.3, 0.9]); fx.limit.ward(p.a, true) }
      break
    }
    case 'full': {
      const c = AURA[e.who]
      fx.sprite(BLOW[e.who], p.x, 0.07, p.z, 5.4, 0.7, c); fx.sprite('drum', p.x, 0.08, p.z, 4.2, 1.4, c)
      fx.sprite('pillar', p.x, 0, p.z - 0.3, 7, 0.7, c); fx.burstSparks(p.x, 0.4, p.z, 90, 8, c, { up: 1.6, gravity: -1, life: 1.1 }); fx.light(1, p.x, 1.6, p.z, 11, c.map((v) => v * 2.4), 0.8); view.shake(0.45)
      break
    }
    case 'thud': fx.sprite('smoke', e.x, 0.25, e.z, 0.8, 0.5, [0.13, 0.11, 0.14], { grow: 1 }); break
    case 'kill':
      if (e.m.boss) {
        const { x, z } = e.m
        fx.sprite('crack', x, 0.05, z, 8, 7, [1.9, 0.6, 0.1]); fx.sprite('drum', x, 0.07, z, 7.5, 3, [1.3, 0.62, 0.14]); fx.dome(x, z, 7, 0.6, EMBER); fx.burstSparks(x, 2, z, 260, 15, GOLD, { up: 0.9, life: 1.5 }); fx.light(1, x, 2.5, z, 22, [3.4, 1.5, 0.35], 2.2); fx.shock(x, z, 2.4); view.shake(1.2); view.punch(1); view.ink()
        for (let i = 0; i < 90; i++) fx.spark(x + rand(1.2, -1.2), rand(4, 0.3), z + rand(1.2, -1.2), rand(1.2, -1.2), rand(3.5, 1), rand(1.2, -1.2), 2, EMBER, -1, rand(3.4))
        for (let i = 0; i < 10; i++) fx.sprite('smoke', x + rand(1.4, -1.4), rand(3, 0.6), z + rand(1.4, -1.4), rand(1.8, 1), 1.6, [0.14, 0.1, 0.1], { grow: 0.9, vel: [0, 1.4, 0], delay: 2.5 + rand(0.9) })
      }
      if (p.souls < SOULS) fx.magic.soul(e.m.x, e.m.z, e.m.scale, e.m.big)
      if (e.m.how === 'ash') { const { m } = e; for (let i = 0; i < 9; i++) fx.spark(m.x + rand(0.4, -0.4), rand(1.7, 0.2) * m.scale, m.z + rand(0.4, -0.4), rand(1.5, -1.5), rand(3.5, 1), rand(1.5, -1.5), 1, m.tone === 2 ? (i % 3 ? VIOLA : LAPIS) : m.tone ? (i % 3 ? EMBER : GOLD) : i % 3 ? PEARL : ROSE, -1, rand(0.35)); fx.sprite('smoke', m.x, 0.9 * m.scale, m.z, 0.9 * m.scale, 1.1, [0.035, 0.03, 0.045], { grow: 0.9, vel: [0, 2, 0], delay: 0.18 }) }
      if (e.m.how === 'split') { fx.sprite('cut', e.m.x, 1.1 * e.m.scale, e.m.z, 2.4 * e.m.scale, 0.26, p.who === 'shade' ? [0.6, 1.5, 1.35] : [1.5, 0.35, 0.12]); fx.burstSparks(e.m.x, 1.1 * e.m.scale, e.m.z, 14, 6, [0.7, 0.02, 0.04], { up: 1.3, gravity: 9, life: 0.8 }) }
      break
    case 'hit': {
      const { m } = e, a = Math.atan2(m.kx || m.x - p.x, m.kz || m.z - p.z), y = 1.05 * m.scale + m.y, soft = SOFT.has(e.source)
      const order = nth('hit'), dim = order < 3 ? 1 : order < 8 ? 0.6 : 0.35
      if (e.crit || soft || order < 7) fx.number(m, e.n, e.crit, soft, false)
      const c = DARK.has(e.source) ? PEARL : COLOUR[e.source] ?? (['fire', 'flare', 'blast', 'ash', 'breath', 'blaze', 'comet'].includes(e.source) ? GOLD : BLOOD)
      if (e.source === 'blue') { if (order < 3) fx.burstSparks(m.x, y, m.z, 3, 4, LAPIS, { up: 0.7, gravity: 0, life: 0.35 }); break }
      if (e.source === 'fire' || e.source === 'breath' || e.source === 'blaze') { fx.burstSparks(m.x, y, m.z, 3, 3, EMBER, { up: 1 }); break }
      // Each fighter's blow opens in its own shape: a burning gash, a snowflake, a jumping spark.
      const mark = c === GOLD ? 'rend' : 'cut'
      // The knight's cuts are drawn by themselves, where they fell.
      if (e.source !== 'cut' && e.source !== 'shred' && (order < 9 || e.crit)) fx.sprite(mark, m.x, y, m.z, (soft ? 0.95 : 1.6) * (e.crit ? 1.4 : 1) * (0.55 + 0.45 * dim) * (mark === 'cut' ? 1 : 0.8), mark === 'cut' ? 0.16 : 0.24, c.map((v) => v * dim))
      if (!soft) { if (!['cut', 'ash', 'blast', 'orbit', 'comet'].includes(e.source) && (order < 4 || (e.crit && order < 9))) fx.sprite('splash', m.x, y, m.z, (e.crit ? 1.05 : 0.65) * (0.5 + 0.5 * dim), 0.17, (e.crit ? GOLD : c).map((v) => v * 0.8 * dim)); fx.burstSparks(m.x, y, m.z, Math.ceil((e.crit ? 18 : 9) * dim), 9, e.crit ? GOLD : [1.3, 0.9, 0.7], { dir: a, cone: 0.8, up: 0.5, life: 0.5 }) }
      fx.burstSparks(m.x, y, m.z, soft ? 2 : 6, 5, [0.5, 0.02, 0.05], { dir: a, cone: 1, up: 0.8, life: 0.7, gravity: 9 })
      if (e.dead && m.how !== 'sunk' && m.how !== 'ash') { fx.sprite('smoke', m.x, y * 0.8, m.z, 1.1 * m.scale, 0.9, [0.1, 0.05, 0.15], { grow: 0.8, vel: [Math.sin(a) * 2, 0.8, Math.cos(a) * 2] }); for (let i = 0; i < 7; i++) fx.spark(m.x + rand(0.4, -0.4), rand(1.2, 0.2), m.z + rand(0.4, -0.4), rand(1, -1), rand(2.5, 0.8), rand(1, -1), 1.3, [1.8, 0.55, 0.15], -1.2, rand(0.6, 0.3)) }
      break
    }
    case 'hurt': fx.sprite('splash', p.x, 1.2, p.z, 0.8, 0.25, [0.7, 0.02, 0.04]); fx.burstSparks(p.x, 1.2, p.z, 14, 6, BLOOD, {}); view.shake(0.35); view.hurt(); break
    case 'fall': fx.sprite('ring', p.x, 0.07, p.z, 5, 0.9, BLOOD); fx.burstSparks(p.x, 1, p.z, 60, 6, BLOOD, { up: 1 }); break
  }
}

// What burns around a fighter whose power is full, then lingering fires, which register themselves once.
export function fires(fx, g, dt, hero) {
  during(fx, g, dt, hero)
  const p = g.player, c = AURA[p.who]
  if (p.counter > 0 || (p.who === 'shade' && p.power >= 100 && !(p.awake > 0))) {
    for (let i = Math.floor(dt * 70 + Math.random()); i > 0; i--) { const k = rand(1); fx.spark(hero.hand.x + hero.dir.x * k * 1.4, hero.hand.y + hero.dir.y * k * 1.4, hero.hand.z + hero.dir.z * k * 1.4, rand(0.8, -0.8), rand(2.2, 0.6), rand(0.8, -0.8), 0.7, c, -1.5) }
    if (Math.random() < dt * 4) fx.sprite(BLOW[p.who], p.x, 0.05, p.z, 1.9, 0.6, c.map((v) => v * 0.6))
  }
  for (const f of g.fires) if (f.t >= 0 && !f.lit) { f.lit = true; for (let i = 0; i < 2; i++) fx.sprite('flame', f.x + rand(0.4, -0.4), 0, f.z + rand(0.4, -0.4), rand(1.9, 1) * (i ? 0.7 : 1), (f.life ?? FIRE.life) - f.t, [1.5, 0.36, 0.06]) }
  if (g.fires.length && Math.random() < dt * 40) { const f = g.fires[Math.floor(Math.random() * g.fires.length)]; if (f.t > 0) fx.spark(f.x, 0.6, f.z, rand(1, -1), rand(3, 1), rand(1, -1), 1.1, EMBER, -1) }
}
