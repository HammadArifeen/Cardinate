/** Goo renderers. WebGL2: clustered smooth-union distance field. Canvas2D: layered strokes with the same silhouette. */
import type { SkinPattern } from '../contract/theme';
import { rgb } from './util';
import type { Layout } from './layout';
import { K_SMIN, MAX_PRIMS, type Sim } from './sim';

export interface GooColours { goo: string; dark: string; light: string; accent: string; pattern: SkinPattern }
/** The lifted tile, composited between the board goo and its own goo. */
export interface Slab { sprite: HTMLCanvasElement; x: number; y: number; size: number; rot: number; under: boolean }
export interface GooFrame { sim: Sim; layout: Layout; scale: number; time: number; slab: Slab | null; shift: [number, number] }
export interface GooRenderer {
  readonly canvas: HTMLCanvasElement;
  setColours(c: GooColours): void;
  draw(f: GooFrame): void;
  destroy(): void;
}

const PATTERNS: SkinPattern[] = ['plain', 'galaxy', 'lava', 'rainbow', 'gold', 'candy', 'ghost', 'swamp'];
const SLOTS = 8, PRIM_W = 256, Q = 32;

const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

const FRAG = (pattern: number) => `#version 300 es
#define PATTERN ${pattern}
precision highp float;precision highp int;precision highp usampler2D;
uniform usampler2D uBins,uPrims;uniform sampler2D uSlab;
uniform vec2 uRes,uOrigin,uShift;uniform float uDpr,uBin,uP,uT,uK;uniform ivec2 uGrid;
uniform vec4 uSlabPos;uniform float uSlabMode;
uniform vec3 uGoo,uDark,uLight,uAcc;
out vec4 frag;
vec4 acc=vec4(0.);
void over(vec3 c,float a){acc=vec4(c*a,a)+acc*(1.-a);}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float px;
float hard(float a,float b){return smoothstep(-px,px,b-a);}
void slab(vec2 p){
 if(uSlabMode<.5)return;
 vec2 q=p-uSlabPos.xy;float c=cos(uSlabPos.w),s=sin(uSlabPos.w);
 q=vec2(q.x*c+q.y*s,q.y*c-q.x*s)/uSlabPos.z+.5;
 if(q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.)return;
 vec4 t=textureLod(uSlab,q,0.);acc=t+acc*(1.-t.a);
}
/* flat colour per skin */
vec3 body(vec2 p){
 vec2 g=p/uP;vec3 c=uGoo;float e=px/uP;
#if PATTERN==1
 float a=noise(g*.55+vec2(uT*.05,0.))+.5*noise(g*1.3-uT*.04);
 c=mix(c,uDark,smoothstep(.72-e,.72+e,a));c=mix(c,mix(uGoo,uLight,.45),smoothstep(.42+e,.42-e,a));
 vec2 k=g*1.5,i=floor(k),f=fract(k)-.5;float h=hash(i);
 if(h>.45){vec2 o=(vec2(hash(i+3.),hash(i+7.))-.5)*.5;vec2 q=abs(f-o);
  float tw=.5+.5*sin(uT*(1.+h*2.)+h*40.);float s=(h-.4)*.42*(.45+.55*tw);
  float d=pow(q.x+.0001,.62)+pow(q.y+.0001,.62);c=mix(c,uAcc,smoothstep(0.,-.12,d-pow(s,.62)*1.25));}
#elif PATTERN==2
 vec2 w=g+.3*vec2(noise(g*1.2+uT*.18),noise(g*1.2+9.-uT*.15));
 float a=abs(noise(w*1.15+vec2(0.,uT*.07))-.5),b=noise(w*.8-uT*.05);
 float crack=a-.05-.035*sin(uT*1.3+b*8.);
 c=mix(uDark,uGoo,smoothstep(.56+e,.56-e,b));
 c=mix(c,uGoo,smoothstep(.075+e,.075-e,crack));c=mix(c,uLight,smoothstep(.03+e,.03-e,crack));c=mix(c,uAcc,smoothstep(e,-e,crack+.01));
#elif PATTERN==3
 float a=g.x*.16+g.y*.22+.55*noise(g*.45+uT*.08)-uT*.045;
 float b=fract(a)*6.;float s=floor(b),f=b-s;float w=e*2.4;
 vec3 r0=s<1.?uGoo:s<2.?vec3(.43,.36,1.):s<3.?uAcc:s<4.?vec3(.45,.95,.62):s<5.?vec3(1.,.86,.42):vec3(1.,.45,.62);
 float s2=mod(s+1.,6.);
 vec3 r1=s2<1.?uGoo:s2<2.?vec3(.43,.36,1.):s2<3.?uAcc:s2<4.?vec3(.45,.95,.62):s2<5.?vec3(1.,.86,.42):vec3(1.,.45,.62);
 c=mix(r0,r1,smoothstep(1.-min(w*1.5,.5),1.,f));c=mix(c,uGoo,.18);
#elif PATTERN==4
 float a=g.x*.5+g.y*.85+.25*sin(g.x*.7+uT*.6)-uT*.12;
 float b=abs(fract(a*.36)-.5)*2.;e*=.8;
 c=mix(uGoo,mix(uGoo,uLight,.75),smoothstep(.66-e,.66+e,b));c=mix(c,vec3(1.),smoothstep(.90-e,.90+e,b));
 c=mix(c,mix(uGoo,uDark,.55),smoothstep(.2+e,.2-e,b));
#elif PATTERN==5
 float a=g.x+g.y+.35*sin(g.y*1.1+uT*.8)+.2*sin(g.x*1.7-uT*.6);
 float b=abs(fract(a*.42)-.5)*2.;c=mix(uGoo,uAcc,smoothstep(.56-e,.56+e,b));
#elif PATTERN==6
 float a=noise(vec2(g.x*1.1,g.y*.8+uT*.35)+.6*noise(g*.9-uT*.2));
 c=mix(uGoo,mix(uGoo,uLight,.55),smoothstep(.52-e,.52+e,a));c=mix(c,uLight,smoothstep(.72-e,.72+e,a));
#elif PATTERN==7
 float a=noise(g*.7+vec2(uT*.06,3.));c=mix(uGoo,mix(uGoo,uDark,.5),smoothstep(.6-e,.6+e,a));
 vec2 k=vec2(g.x*1.05,g.y*.8+uT*.16);k.x+=.5*mod(floor(k.y),2.);vec2 i=floor(k);float h=hash(i);
 if(h>.35){vec2 f=fract(k)-.5-(vec2(hash(i+5.),.5)-.5)*.4;float r=.10+.16*h,d=length(f*vec2(1.,1.2));
  c=mix(c,uLight,smoothstep(e,-e,abs(d-r)-.035));c=mix(c,uLight,smoothstep(e,-e,length(f+r*.35)-r*.22));}
#endif
 return c;
}
void shade(vec2 p,float S,vec2 N,float H,bool lifted){
 float d=-uK*log(S);vec2 n=N/S;float nl=length(n);vec2 m=nl>.001?n/nl:vec2(0.);
 float u=-d/uP;px=.75/uDpr;float e=px/uP;H/=S;
 /* flat contact shade below the goo */
 float sh=smoothstep(px,-px,d-2.2*n.y*step(0.,n.y)-.4);
 if(d>-px)over(uDark*.55,sh*.32);
 float a=smoothstep(px,-px,d);if(a<=0.)return;
 vec3 c=body(lifted?p-uShift:p);
 c=mix(c,mix(uGoo,uLight,.8),H*.62);
 float lit=dot(m,vec2(-.62,-.785)),k=smoothstep(.25,.75,nl);
 /* shaded belly bottom-right, dark rim all round */
 vec3 rim=mix(uDark,uGoo,H*.35);
 float belly=.10+.13*smoothstep(-.1,-.95,lit)*k;
 c=mix(c,mix(c,rim,.5),smoothstep(e,-e,u-belly));
 c=mix(c,rim,smoothstep(e,-e,u-.062-.03*smoothstep(0.,-1.,lit)));
 /* sheen band */
 float w=smoothstep(.35,.8,lit)*k;
 c=mix(c,mix(uLight,vec3(1.),H*.5),smoothstep(e,-e,abs(u-.185)-.062*w+e*.6)*step(.02,w));
#if PATTERN==6
 a*=.80+.2*smoothstep(.2,.05,u);
#endif
 over(c,a);
}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr-uOrigin;
 vec2 b=(p+uOrigin)/uBin;ivec2 bi=min(ivec2(b),uGrid-1);
 float S=0.,H=0.;vec2 N=vec2(0.);bool lifted=false,done=false;
 if(uSlabMode>1.5)slab(p);
 for(int i=0;i<${SLOTS}&&!done;i++){
  uvec4 q=texelFetch(uBins,ivec2(bi.x*${SLOTS}+i,bi.y),0);
  for(int j=0;j<4;j++){
   uint id=q[j];if(id==0xffffu){done=true;break;}
   if((id&0x8000u)!=0u&&S>0.){shade(p,S,N,H,lifted);S=0.;H=0.;N=vec2(0.);}
   if((id&0x4000u)!=0u&&!lifted){lifted=true;if(uSlabMode<1.5)slab(p);}
   id&=0x3fffu;uvec4 v=texelFetch(uPrims,ivec2(id&255u,id>>8),0);
   vec2 A=vec2(v.x&0xffffu,v.x>>16)/${Q}.-uOrigin,B=vec2(v.y&0xffffu,v.y>>16)/${Q}.-uOrigin;
   vec3 r=vec3(v.z&0xffffu,v.z>>16,v.w&0xffffu)/256.;float h=float(v.w>>16)/255.;
   vec2 ab=B-A,ap=p-A;float l=dot(ab,ab),t=l>.01?clamp(dot(ap,ab)/l,0.,1.):0.;
   vec2 o=ap-ab*t;float L=length(o);
   float R=mix(r.x,r.y,t)+(r.z-.5*(r.x+r.y))*4.*t*(1.-t);
   float w=exp((R-L)/uK);S+=w;N+=w*o/max(L,.001);H+=w*h;
  }
 }
 if(S>0.)shade(p,S,N,H,lifted);
 if(!lifted&&uSlabMode>.5&&uSlabMode<1.5)slab(p);
 frag=acc;
}`;

class GooGL implements GooRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private progs = new Map<number, { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }>();
  private binTex!: WebGLTexture; private primTex!: WebGLTexture; private slabTex!: WebGLTexture;
  private prims = new Uint32Array(PRIM_W * Math.ceil(MAX_PRIMS / PRIM_W) * 4);
  private bins = new Uint16Array(0);
  private fill = new Uint8Array(0); private last = new Int32Array(0);
  private cols = 0; private rows = 0;
  private col: GooColours | null = null;
  private slabSrc: HTMLCanvasElement | null = null;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    this.canvas = canvas; this.gl = gl;
    this.init();
  }
  private init() {
    const gl = this.gl;
    const tex = (filter: number) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.binTex = tex(gl.NEAREST); this.primTex = tex(gl.NEAREST); this.slabTex = tex(gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, this.primTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, PRIM_W, Math.ceil(MAX_PRIMS / PRIM_W));
    gl.bindTexture(gl.TEXTURE_2D, this.slabTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.bindVertexArray(gl.createVertexArray());
    gl.disable(gl.BLEND); gl.disable(gl.DITHER);
    this.program(0);
  }
  private program(pattern: number) {
    const have = this.progs.get(pattern);
    if (have) return have;
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG(pattern)]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    const u: Record<string, WebGLUniformLocation | null> = {};
    for (const n of ['uBins', 'uPrims', 'uSlab', 'uRes', 'uOrigin', 'uShift', 'uDpr', 'uBin', 'uP', 'uT', 'uK', 'uGrid', 'uSlabPos', 'uSlabMode', 'uGoo', 'uDark', 'uLight', 'uAcc']) u[n] = gl.getUniformLocation(p, n);
    const out = { p, u };
    this.progs.set(pattern, out);
    return out;
  }
  setColours(c: GooColours) { this.col = c; this.program(Math.max(0, PATTERNS.indexOf(c.pattern))); }

  private upload(f: GooFrame) {
    const gl = this.gl, { sim, layout: l } = f, bin = l.pitch / 2, ox = 0, oy = l.bleed;
    const W = l.w, H = l.h + l.bleed * 2, cols = Math.ceil(W / bin), rows = Math.ceil(H / bin);
    if (cols !== this.cols || rows !== this.rows) {
      this.cols = cols; this.rows = rows;
      this.bins = new Uint16Array(cols * rows * SLOTS * 4);
      this.fill = new Uint8Array(cols * rows); this.last = new Int32Array(cols * rows);
      gl.deleteTexture(this.binTex);
      this.binTex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, this.binTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16UI, cols * SLOTS, rows);
    }
    const { fill, last, bins, prims } = this, P = sim.prim, stride = SLOTS * 4, half = bin / 2;
    fill.fill(0);
    for (let n = 0; n < sim.count; n++) {
      const i = sim.order[n], o = i * 8, w = n * 4;
      const ax = P[o] + ox, ay = P[o + 1] + oy, bx = P[o + 2] + ox, by = P[o + 3] + oy, ra = P[o + 4], rb = P[o + 5], rm = P[o + 6];
      const u16 = (v: number) => (v <= 0 ? 0 : v >= 65535 ? 65535 : v | 0);
      prims[w] = (u16(ax * Q) | (u16(ay * Q) << 16)) >>> 0;
      prims[w + 1] = (u16(bx * Q) | (u16(by * Q) << 16)) >>> 0;
      prims[w + 2] = (u16(ra * 256) | (u16(rb * 256) << 16)) >>> 0;
      prims[w + 3] = (u16(rm * 256) | (u16(P[o + 7] * 255) << 16)) >>> 0;
      const R = Math.max(ra, rb, rm) + l.pitch * 0.26, g = sim.primGroup[i], flag = n >= sim.overFrom ? 0x4000 : 0;
      const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - R) / bin)), x1 = Math.min(cols - 1, Math.floor((Math.max(ax, bx) + R) / bin));
      const y0 = Math.max(0, Math.floor((Math.min(ay, by) - R) / bin)), y1 = Math.min(rows - 1, Math.floor((Math.max(ay, by) + R) / bin));
      const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy, reach = (R + half * 1.415) ** 2;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const cx = x * bin + half - ax, cy = y * bin + half - ay;
        let t = len > 0.01 ? (cx * dx + cy * dy) / len : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = cx - dx * t, ey = cy - dy * t;
        if (ex * ex + ey * ey > reach) continue;
        const c = y * cols + x, k = fill[c];
        if (k >= stride) continue;
        bins[c * stride + k] = n | flag | (k > 0 && last[c] !== g ? 0x8000 : 0);
        last[c] = g; fill[c] = k + 1;
      }
    }
    for (let c = 0, e = cols * rows; c < e; c++) if (fill[c] < stride) bins[c * stride + fill[c]] = 0xffff;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.binTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols * SLOTS, rows, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, bins);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.primTex);
    const lines = Math.ceil(sim.count / PRIM_W);
    if (lines) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PRIM_W, lines, gl.RGBA_INTEGER, gl.UNSIGNED_INT, prims);
  }
  draw(f: GooFrame) {
    const gl = this.gl, l = f.layout, c = this.col;
    if (!c || gl.isContextLost()) return;
    const w = Math.round(l.w * f.scale), h = Math.round((l.h + l.bleed * 2) * f.scale);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.upload(f);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.slabTex);
    if (f.slab && f.slab.sprite !== this.slabSrc) {
      this.slabSrc = f.slab.sprite;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f.slab.sprite);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    const { p, u } = this.program(Math.max(0, PATTERNS.indexOf(c.pattern)));
    gl.viewport(0, 0, w, h);
    gl.useProgram(p);
    gl.uniform1i(u.uBins, 0); gl.uniform1i(u.uPrims, 1); gl.uniform1i(u.uSlab, 2);
    gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uOrigin, 0, l.bleed); gl.uniform2f(u.uShift, f.shift[0], f.shift[1]);
    gl.uniform1f(u.uDpr, f.scale); gl.uniform1f(u.uBin, l.pitch / 2); gl.uniform1f(u.uP, l.pitch); gl.uniform1f(u.uT, f.time % 600);
    gl.uniform1f(u.uK, K_SMIN * l.pitch); gl.uniform2i(u.uGrid, this.cols, this.rows);
    const s = f.slab;
    gl.uniform1f(u.uSlabMode, s ? (s.under ? 2 : 1) : 0);
    if (s) gl.uniform4f(u.uSlabPos, s.x, s.y, s.size, s.rot);
    const set = (loc: WebGLUniformLocation | null, hex: string) => { const v = rgb(hex); gl.uniform3f(loc, v[0], v[1], v[2]); };
    set(u.uGoo, c.goo); set(u.uDark, c.dark); set(u.uLight, c.light); set(u.uAcc, c.accent);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  destroy() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

class Goo2D implements GooRenderer {
  private g: CanvasRenderingContext2D;
  private col: GooColours | null = null;
  constructor(readonly canvas: HTMLCanvasElement) { this.g = canvas.getContext('2d')!; }
  setColours(c: GooColours) { this.col = c; }
  draw(f: GooFrame) {
    const g = this.g, l = f.layout, c = this.col, sim = f.sim, P = sim.prim, p = l.pitch;
    if (!c) return;
    const w = Math.round(l.w * f.scale), h = Math.round((l.h + l.bleed * 2) * f.scale);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    g.setTransform(f.scale, 0, 0, f.scale, 0, l.bleed * f.scale);
    g.lineCap = 'round';
    const slab = () => {
      const s = f.slab!;
      g.save(); g.translate(s.x, s.y); g.rotate(s.rot);
      g.drawImage(s.sprite, -s.size / 2, -s.size / 2, s.size, s.size); g.restore();
    };
    /** every primitive in [from,to) shrunk by `inset` and moved */
    const layer = (from: number, to: number, inset: number, dx: number, dy: number, style: string) => {
      g.fillStyle = g.strokeStyle = style;
      for (let n = from; n < to; n++) {
        const o = sim.order[n] * 8, ax = P[o] + dx, ay = P[o + 1] + dy, bx = P[o + 2] + dx, by = P[o + 3] + dy;
        const ra = P[o + 4] - inset, rb = P[o + 5] - inset, m = P[o + 6] - inset;
        if (ra > 0) { g.beginPath(); g.arc(ax, ay, ra, 0, 6.3); g.fill(); }
        if (ax === bx && ay === by) continue;
        if (rb > 0) { g.beginPath(); g.arc(bx, by, rb, 0, 6.3); g.fill(); }
        if (m > 0) { g.lineWidth = m * 2; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
      }
    };
    const paint = (from: number, to: number) => {
      if (to <= from) return;
      g.globalAlpha = 0.3; layer(from, to, 0, 0, 2.4, c.dark); g.globalAlpha = 1;
      for (let n = from; n < to;) {
        const id = sim.primGroup[sim.order[n]];
        let e = n + 1;
        while (e < to && sim.primGroup[sim.order[e]] === id) e++;
        layer(n, e, 0, 0, 0, c.dark);
        layer(n, e, p * 0.085, -p * 0.02, -p * 0.02, c.goo);
        n = e;
      }
      for (let n = from; n < to; n++) {
        const o = sim.order[n] * 8, r = P[o + 4], heat = P[o + 7];
        if (heat > 0.05) { g.globalAlpha = heat * 0.6; g.fillStyle = c.light; g.beginPath(); g.arc(P[o], P[o + 1], r * 0.8, 0, 6.3); g.fill(); g.globalAlpha = 1; }
      }
      for (const a of sim.actors) for (const n of a.nodes) {
        if (n.r < 0.3 || a.over !== (from >= sim.overFrom && sim.overFrom < sim.count)) continue;
        const up = n.adj.some((m) => m.ty < n.ty - p * 0.5), left = n.adj.some((m) => m.tx < n.tx - p * 0.5);
        if (up && left) continue;
        const r = 0.27 * p * a.s * n.r, mid = up ? Math.PI : left ? Math.PI * 1.5 : Math.PI * 1.25;
        g.strokeStyle = c.light; g.lineWidth = p * 0.1 * a.s; g.beginPath(); g.arc(n.x, n.y, r, mid - 0.55, mid + 0.55); g.stroke();
        if (!up && !left) { g.strokeStyle = '#fff'; g.beginPath(); g.arc(n.x, n.y, r, mid - 0.12, mid + 0.2); g.stroke(); }
      }
    };
    if (f.slab?.under) slab();
    paint(0, sim.overFrom);
    if (f.slab && !f.slab.under) slab();
    paint(sim.overFrom, sim.count);
  }
  destroy() {}
}

/** Picks the best renderer and swaps between them when the GPU context comes and goes. */
export class Goo {
  private gl: GooGL | null = null;
  private flat: Goo2D | null = null;
  private colours: GooColours | null = null;
  constructor(private mount: (c: HTMLCanvasElement) => void, private redraw: () => void, force2d = false) { if (force2d) this.useFlat(); else this.start(); }
  private start() {
    const canvas = document.createElement('canvas');
    try {
      this.gl = new GooGL(canvas);
      if (this.colours) this.gl.setColours(this.colours);
    } catch { this.gl = null; this.useFlat(); return; }
    this.mount(canvas);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.gl?.canvas !== canvas) return; this.gl = null; this.useFlat(); this.redraw(); });
    canvas.addEventListener('webglcontextrestored', () => { this.start(); this.redraw(); });
  }
  private useFlat() {
    this.flat ??= new Goo2D(document.createElement('canvas'));
    if (this.colours) this.flat.setColours(this.colours);
    this.mount(this.flat.canvas);
  }
  get active(): GooRenderer { return this.gl ?? this.flat!; }
  get accelerated() { return !!this.gl; }
  setColours(c: GooColours) {
    this.colours = c;
    try { this.active.setColours(c); } catch { this.gl = null; this.useFlat(); }
  }
  draw(f: GooFrame) { this.active.draw(f); }
  destroy() { const g = this.gl; this.gl = null; g?.destroy(); }
}
