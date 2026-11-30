/* ── Gradient Lab · WebGL2 renderer ───────────────────────────────────────
   gradient → (warp) → (liquid) → (blur) → (bars) → (shimmer) → (glow) → composite (colour, contrast, bands,
   vignette, floor, grain, dither) → text and texture layers (blend modes, alpha key).
   Renders on demand; never loops by itself. */
const GL_RENDER = (() => {
  const VS = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

  const COMMON = `#version 300 es
  precision highp float;
  precision highp int;
  out vec4 o;
  vec3 lab2lin(vec3 c){
    float l_=c.x+0.3963377774*c.y+0.2158037573*c.z;
    float m_=c.x-0.1055613458*c.y-0.0638541728*c.z;
    float s_=c.x-0.0894841775*c.y-1.2914855480*c.z;
    float l=l_*l_*l_, m=m_*m_*m_, s=s_*s_*s_;
    return vec3(4.0767416621*l-3.3077115913*m+0.2309699292*s,
               -1.2684380046*l+2.6097574011*m-0.3413193965*s,
               -0.0041960863*l-0.7034186147*m+1.7076147010*s);
  }
  vec3 lin2lab(vec3 c){
    vec3 lms = vec3(0.4122214708*c.r+0.5363325363*c.g+0.0514459929*c.b,
                    0.2119034982*c.r+0.6806995451*c.g+0.1073969566*c.b,
                    0.0883024619*c.r+0.2817188376*c.g+0.6299787005*c.b);
    lms = sign(lms)*pow(abs(lms), vec3(1.0/3.0));
    return vec3(0.2104542553*lms.x+0.7936177850*lms.y-0.0040720468*lms.z,
                1.9779984951*lms.x-2.4285922050*lms.y+0.4505937099*lms.z,
                0.0259040371*lms.x+0.7827717662*lms.y-0.8086757660*lms.z);
  }
  vec3 lin2srgb(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(vec3(0.0031308), c)); }
  vec3 srgb2lin(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c/12.92, pow((c+0.055)/1.055, vec3(2.4)), step(vec3(0.04045), c)); }
  float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  `;

  // ── Pass 1: gradient ──
  const FS_GRAD = COMMON + `
  uniform sampler2D uPts; uniform sampler2D uVerts;
  uniform int uCount; uniform vec2 uRes; uniform float uAspect; uniform float uBlendPow; uniform float uMagnet;
  uniform vec3 uBgLab; uniform float uTransparent; uniform float uSeed;
  float cross2(vec2 a, vec2 b){ return a.x*b.y - a.y*b.x; }
  float polyD(vec2 q, float n, float star){
    float sec = 6.2831853/n;
    float a = atan(q.y, q.x) + 1.5707963;
    float phi = mod(a, sec); phi = min(phi, sec - phi);
    float ri = mix(cos(sec*0.5), 0.06, star);
    vec2 v1 = vec2(1.0, 0.0), v2 = ri*vec2(cos(sec*0.5), sin(sec*0.5)), e = v2 - v1;
    vec2 u = vec2(cos(phi), sin(phi));
    float rEdge = cross2(v1, e) / cross2(u, e);
    return length(q) / max(rEdge, 1e-4);
  }
  float sdPoly(vec2 p, int row, int n){
    vec2 v0 = texelFetch(uVerts, ivec2(0, row), 0).xy;
    float d = dot(p-v0, p-v0); float s = 1.0;
    for (int k = 0; k < 16; k++){
      if (k >= n) break;
      int j = (k == 0) ? n-1 : k-1;
      vec2 vi = texelFetch(uVerts, ivec2(k, row), 0).xy;
      vec2 vj = texelFetch(uVerts, ivec2(j, row), 0).xy;
      vec2 e = vj - vi, w = p - vi;
      vec2 b = w - e*clamp(dot(w, e)/dot(e, e), 0.0, 1.0);
      d = min(d, dot(b, b));
      bvec3 c = bvec3(p.y >= vi.y, p.y < vj.y, e.x*w.y > e.y*w.x);
      if (all(c) || all(not(c))) s *= -1.0;
    }
    return s*sqrt(d);
  }
  vec3 blendOp(int m, vec3 b, vec3 s){
    if (m == 3) return b*s;
    if (m == 4) return mix(2.0*b*s, 1.0-2.0*(1.0-b)*(1.0-s), step(0.5, b));
    if (m == 5) return min(b, s);
    if (m == 6) return max(b, s);
    if (m == 7) return mix(b-(1.0-2.0*s)*b*(1.0-b), b+(2.0*s-1.0)*(sqrt(b)-b), step(0.5, s));
    if (m == 8) return mix(2.0*b*s, 1.0-2.0*(1.0-b)*(1.0-s), step(0.5, s));
    if (m == 9) return abs(b - s);
    if (m == 10) return b + s - 2.0*b*s;
    return s;
  }
  // shape distance: 0 at the centre, 1 at the edge; q is the local position
  float shapeDist(int i, vec2 uv, out vec2 q){
    vec4 t0 = texelFetch(uPts, ivec2(0,i), 0), t1 = texelFetch(uPts, ivec2(1,i), 0);
    vec4 t2 = texelFetch(uPts, ivec2(2,i), 0), t4 = texelFetch(uPts, ivec2(4,i), 0), t5 = texelFetch(uPts, ivec2(5,i), 0);
    vec2 p = uv - t0.xy; p.x *= uAspect;
    float c = cos(t1.x), s = sin(t1.x);
    p = vec2(c*p.x + s*p.y, -s*p.x + c*p.y);
    q = p / max(t0.zw, vec2(1e-4));
    int shape = int(t1.w + 0.5);
    float d;
    if (shape == 0) d = length(q);
    else if (shape == 1){
      float n = 2.0 + (1.0 - t2.y)*22.0; vec2 aq = abs(q); float m = max(max(aq.x, aq.y), 1e-5);
      d = m*pow(pow(aq.x/m, n) + pow(aq.y/m, n), 1.0/n);
    }
    else if (shape == 2) d = abs(q.y);
    else if (shape == 3) d = polyD(q, t2.z, t2.w);
    else if (shape == 5) d = abs(length(q) - 1.0) / max(t2.y, 0.01);
    else {
      int n = int(t5.w + 0.5);
      d = n >= 3 ? 1.0 + sdPoly(q, i, n)/max(t4.w, 0.05) : 1e3;
    }
    return d;
  }
  // weight and colour of point i at distance d
  float pointFromDist(int i, float d, vec2 q, out vec3 lab, out vec3 rgb){
    vec4 t1 = texelFetch(uPts, ivec2(1,i), 0), t3 = texelFetch(uPts, ivec2(3,i), 0);
    vec4 t4 = texelFetch(uPts, ivec2(4,i), 0), t5 = texelFetch(uPts, ivec2(5,i), 0);
    float w = pow(clamp(1.0 - d, 0.0, 1.0), t1.y) * t1.z * t3.w;
    int fill = int(t3.x + 0.5);
    float tt = 0.0;
    if (fill == 1){ vec2 dir = vec2(cos(t3.y), sin(t3.y)); tt = dot(q, dir)*0.5 + 0.5; }
    else if (fill == 2){ tt = clamp(d, 0.0, 1.0); }
    if (fill > 0){
      tt = clamp((tt - 0.5)/max(t3.z, 0.02) + 0.5, 0.0, 1.0);
      tt = tt*tt*(3.0 - 2.0*tt);
    }
    lab = mix(t4.xyz, t5.xyz, tt);
    rgb = lin2srgb(lab2lin(lab));
    return w;
  }
  // returns weight, colour lab in col
  float evalPoint(int i, vec2 uv, out vec3 lab, out vec3 rgb){
    vec4 t0 = texelFetch(uPts, ivec2(0,i), 0), t1 = texelFetch(uPts, ivec2(1,i), 0);
    vec4 t2 = texelFetch(uPts, ivec2(2,i), 0), t3 = texelFetch(uPts, ivec2(3,i), 0);
    vec4 t4 = texelFetch(uPts, ivec2(4,i), 0), t5 = texelFetch(uPts, ivec2(5,i), 0);
    vec4 t6 = texelFetch(uPts, ivec2(6,i), 0), t7 = texelFetch(uPts, ivec2(7,i), 0);
    vec2 p = uv - t0.xy; p.x *= uAspect;
    float c = cos(t1.x), s = sin(t1.x);
    p = vec2(c*p.x + s*p.y, -s*p.x + c*p.y);
    vec2 q = p / max(t0.zw, vec2(1e-4));
    int shape = int(t1.w + 0.5);
    float d;
    if (shape == 0) d = length(q);
    else if (shape == 1){
      float n = 2.0 + (1.0 - t2.y)*22.0; vec2 aq = abs(q); float m = max(max(aq.x, aq.y), 1e-5);
      d = m*pow(pow(aq.x/m, n) + pow(aq.y/m, n), 1.0/n);
    }
    else if (shape == 2) d = abs(q.y);
    else if (shape == 3) d = polyD(q, t2.z, t2.w);
    else if (shape == 5) d = abs(length(q) - 1.0) / max(t2.y, 0.01);
    else {
      int n = int(t5.w + 0.5);
      d = n >= 3 ? 1.0 + sdPoly(q, i, n)/max(t4.w, 0.05) : 1e3;
    }
    float w = pow(clamp(1.0 - d, 0.0, 1.0), t1.y) * t1.z * t3.w;
    int fill = int(t3.x + 0.5);
    float tt = 0.0;
    if (fill == 1){ vec2 dir = vec2(cos(t3.y), sin(t3.y)); tt = dot(q, dir)*0.5 + 0.5; }
    else if (fill == 2){ tt = clamp(d, 0.0, 1.0); }
    if (fill > 0){
      tt = clamp((tt - 0.5)/max(t3.z, 0.02) + 0.5, 0.0, 1.0);
      tt = tt*tt*(3.0 - 2.0*tt);
    }
    lab = mix(t4.xyz, t5.xyz, tt);
    rgb = lin2srgb(lab2lin(lab));
    return w;
  }
  void main(){
    vec2 uv = vec2(gl_FragCoord.x/uRes.x, 1.0 - gl_FragCoord.y/uRes.y);
    vec3 acc = vec3(0.0); float wsum = 0.0, cov = 0.0;
    vec3 lab, rgb;
    // Magnet (metaballs): every Mesh point gives off a soft field that reaches past its edge.
    // Each shape grows where the other points' fields are strong, so neighbours bulge toward
    // each other and fuse into one blob instead of just overlapping.
    float dist[16]; vec2 qs[16]; float field[16]; float ftot = 0.0;
    for (int i = 0; i < 16; i++){
      dist[i] = 1e3; field[i] = 0.0; qs[i] = vec2(0.0);
      if (i >= uCount) break;
      if (int(texelFetch(uPts, ivec2(2,i), 0).x + 0.5) != 0) continue;
      float d = shapeDist(i, uv, qs[i]); dist[i] = d;
      if (uMagnet > 0.0){
        float on = texelFetch(uPts, ivec2(1,i), 0).z * texelFetch(uPts, ivec2(3,i), 0).w;
        float r = clamp(1.0 - (d/1.8)*(d/1.8), 0.0, 1.0);
        field[i] = r*r*on; ftot += field[i];
      }
    }
    for (int i = 0; i < 16; i++){
      if (i >= uCount) break;
      if (dist[i] > 999.0) continue;
      float d = dist[i];
      if (uMagnet > 0.0) d -= uMagnet * 0.6 * (ftot - field[i]);
      float w = pointFromDist(i, d, qs[i], lab, rgb);
      float wp = pow(w, uBlendPow);
      acc += lab*wp; wsum += wp; cov += w;
    }
    vec3 meshLab = wsum > 1e-6 ? acc/wsum : uBgLab;
    float cv = clamp(cov, 0.0, 1.0);
    vec3 col; float alpha;
    if (uTransparent > 0.5){ col = lin2srgb(lab2lin(meshLab)); alpha = cv; }
    else { col = lin2srgb(lab2lin(mix(uBgLab, meshLab, cv))); alpha = 1.0; }
    for (int i = 0; i < 16; i++){
      if (i >= uCount) break;
      int blend = int(texelFetch(uPts, ivec2(2,i), 0).x + 0.5);
      if (blend == 0) continue;
      float w = clamp(evalPoint(i, uv, lab, rgb), 0.0, 1.0);
      if (blend == 1) col += rgb*w;
      else if (blend == 2) col = 1.0 - (1.0 - col)*(1.0 - rgb*w);
      else col = mix(col, blendOp(blend, clamp(col, 0.0, 1.0), rgb), w);
      if (uTransparent > 0.5){
        if (blend <= 2 || alpha < 0.001){ col = alpha < 0.001 ? rgb : col; }
        alpha = alpha + w*(1.0 - alpha);
      }
    }
    col += (h21(gl_FragCoord.xy + uSeed) - 0.5)/1024.0;
    o = vec4(max(col, 0.0), alpha);
  }`;

  // ── Liquid: a flowing domain warp, stretched along one direction, with an optional glossy sheen ──
  const FS_LIQUID = COMMON + `
  uniform sampler2D uSrc; uniform vec2 uRes; uniform float uAspect;
  uniform vec4 uL1;   // amount, scale, angle (rad), stretch
  uniform vec4 uL2;   // detail, shine, phase (rad), seed
  vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
  vec2 field(vec2 uv){
    vec2 p = (uv - 0.5)*vec2(uAspect, 1.0);
    p = rot(p, -uL1.z);
    p.x *= 1.0 - 0.75*uL1.w;                       // stretch the folds along the direction
    vec2 q = p*uL1.y*2.6 + uL2.w;
    float ph = uL2.z;
    vec2 d1 = vec2(sin(q.y*1.0 + 1.7*sin(q.x*0.8 + ph)), cos(q.x*0.9 + 1.3*sin(q.y*1.1 - ph)));
    vec2 q2 = q + 1.4*d1;
    vec2 d2 = vec2(sin(q2.y*1.9 + 2.0*ph + 1.3), cos(q2.x*2.1 - 2.0*ph + 0.7));
    vec2 d = d1 + uL2.x*0.6*d2;
    return rot(d, uL1.z)*vec2(1.0/uAspect, 1.0)*uL1.x*0.38;
  }
  vec2 mirrorRepeat(vec2 t){ return 1.0 - abs(1.0 - mod(t, 2.0)); }
  void main(){
    vec2 tc = gl_FragCoord.xy/uRes; vec2 uv = vec2(tc.x, 1.0 - tc.y);
    vec2 d = field(uv);
    vec2 suv = mirrorRepeat(uv + d);
    vec4 c = texture(uSrc, vec2(suv.x, 1.0 - suv.y));
    if (uL2.y > 0.0){
      // sheen from how sharply the flow folds: a fake normal from the warp field
      // treat the flow as a soft height map (wide sample spacing keeps the gloss broad, not scratchy)
      float e = 0.012;
      vec2 fx1 = field(uv + vec2(e, 0.0)), fx0 = field(uv - vec2(e, 0.0));
      vec2 fy1 = field(uv + vec2(0.0, e)), fy0 = field(uv - vec2(0.0, e));
      float hx = (fx1.x + fx1.y) - (fx0.x + fx0.y), hy = (fy1.x + fy1.y) - (fy0.x + fy0.y);
      vec3 n = normalize(vec3(-hx, -hy, e*2.0*(0.4 + max(uL1.x, 0.05))));
      float spec = pow(max(dot(n, normalize(vec3(-0.35, 0.45, 0.82))), 0.0), 9.0);
      float shade = dot(n, normalize(vec3(0.35, -0.45, 0.82)));
      c.rgb = c.rgb*(1.0 - uL2.y*0.35*(1.0 - shade)) + vec3(spec)*uL2.y*0.55;
    }
    o = vec4(max(c.rgb, 0.0), c.a);
  }`;

  // ── Bars mask: slices the image into bars; each bar can slide and be mirrored ──
  const FS_BARS = COMMON + `
  uniform sampler2D uSrc; uniform vec2 uRes; uniform float uAspect;
  uniform vec4 uB1;   // count, angle (rad), gap, softness
  uniform vec4 uB2;   // depth, offset, mirror mode (0 off, 1 alternate, 2 inside each bar, 3 all), gap darkness
  vec2 mirrorRepeat(vec2 t){ return 1.0 - abs(1.0 - mod(t, 2.0)); }
  void main(){
    vec2 tc = gl_FragCoord.xy/uRes; vec2 uv = vec2(tc.x, 1.0 - tc.y);
    vec2 p = (uv - 0.5)*vec2(uAspect, 1.0);
    float c = cos(uB1.y), s = sin(uB1.y);
    vec2 r = vec2(c*p.x + s*p.y, -s*p.x + c*p.y);   // r.x along the bars, r.y across them
    float span = length(vec2(uAspect, 1.0));
    float v = r.y/span*uB1.x + uB1.x*0.5;
    float k = floor(v), f = fract(v);
    float odd = mod(k, 2.0);
    int mode = int(uB2.z + 0.5);
    vec2 q = r;
    q.x += (odd > 0.5 ? 1.0 : -1.0)*uB2.y*span*0.5;     // alternate bars slide opposite ways
    if (mode == 1 && odd > 0.5) q.x = -q.x;            // every other bar flipped along its length
    if (mode == 3) q.x = -q.x;                         // every bar flipped
    if (mode == 2) q.y = (k + (f < 0.5 ? f : 1.0 - f) - uB1.x*0.5)/uB1.x*span;   // each bar mirrored about its centre line
    vec2 back = vec2(c*q.x - s*q.y, s*q.x + c*q.y)/vec2(uAspect, 1.0) + 0.5;
    vec2 suv = mirrorRepeat(back);
    vec4 col = texture(uSrc, vec2(suv.x, 1.0 - suv.y));
    // gaps, soft edges and a little bevel so the bars read as strips
    float g = uB1.z*0.5, soft = max(uB1.w*0.25, 0.002);
    float inside = smoothstep(g, g + soft, f)*(1.0 - smoothstep(1.0 - g - soft, 1.0 - g, f));
    float lit = 1.0 + uB2.x*(0.22*(1.0 - smoothstep(g, g + 0.3, f)) - 0.38*smoothstep(0.55, 1.0 - g, f));
    col.rgb *= lit;
    col.rgb = mix(col.rgb*(1.0 - uB2.w), col.rgb, inside);
    o = vec4(max(col.rgb, 0.0), col.a);
  }`;

  // ── Shimmer: a soft band of light sweeping across, with optional twinkling sparkle ──
  const FS_SHIMMER = COMMON + `
  uniform sampler2D uSrc; uniform vec2 uRes; uniform float uAspect;
  uniform vec4 uS1;   // strength, angle (rad), width, softness
  uniform vec4 uS2;   // phase (in periods), spacing, sparkle, light mask
  uniform vec3 uSTint;
  void main(){
    vec2 tc = gl_FragCoord.xy/uRes; vec2 uv = vec2(tc.x, 1.0 - tc.y);
    vec4 c = texture(uSrc, tc);
    vec2 p = (uv - 0.5)*vec2(uAspect, 1.0);
    float span = length(vec2(uAspect, 1.0));
    float v = (cos(uS1.y)*p.x + sin(uS1.y)*p.y)/span;            // across the band, about -0.5..0.5
    float per = uS2.y;
    float f = fract(v/per - uS2.x + 0.5) - 0.5;                   // distance from the nearest band centre, in periods
    float d = abs(f)*per, hw = max(uS1.z*0.5, 0.001);
    float band = smoothstep(hw, hw*(1.0 - max(uS1.w, 0.02)), d);
    band *= band*(3.0 - 2.0*band);
    float lum = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
    float m = mix(1.0, smoothstep(0.08, 0.75, lum), uS2.w);
    // sparkle: specks that twinkle a few times per sweep; they repeat every period, so loops stay seamless
    float spark = 0.0;
    if (uS2.z > 0.0){
      vec2 cell = floor(gl_FragCoord.xy/max(uRes.y/540.0, 1.0)/2.0);
      float tw = floor(fract(uS2.x)*36.0);
      float n = h21(cell + tw*17.13);
      spark = smoothstep(1.0 - 0.05*uS2.z, 1.0, n)*smoothstep(0.0, 0.6, band)*(1.5 + 2.0*uS2.z);
    }
    c.rgb += uSTint*uS1.x*m*(band*0.85 + spark);
    o = vec4(max(c.rgb, 0.0), c.a);
  }`;

  // ── Layer: composites one text or texture layer over everything below it ──
  // Blend modes work like Photoshop's, in display colour. The alpha key turns the layer into a stencil:
  // "show below inside" keeps what's under it only where the layer is; "knockout" cuts the layer out.
  const FS_LAYER = COMMON + `
  uniform sampler2D uBase; uniform sampler2D uLayer; uniform vec2 uRes;
  uniform int uMode; uniform int uKey; uniform float uOpacity; uniform vec3 uBg; uniform float uTransparent;
  float soft(float b, float s){ return s < 0.5 ? b - (1.0 - 2.0*s)*b*(1.0 - b) : b + (2.0*s - 1.0)*((b < 0.25 ? ((16.0*b - 12.0)*b + 4.0)*b : sqrt(b)) - b); }
  vec3 blendc(vec3 b, vec3 s, int m){
    if (m == 1) return b*s;
    if (m == 2) return b + s - b*s;
    if (m == 3) return mix(2.0*b*s, 1.0 - 2.0*(1.0 - b)*(1.0 - s), step(0.5, b));
    if (m == 4) return vec3(soft(b.r, s.r), soft(b.g, s.g), soft(b.b, s.b));
    if (m == 5) return mix(2.0*b*s, 1.0 - 2.0*(1.0 - b)*(1.0 - s), step(0.5, s));
    if (m == 6) return min(b, s);
    if (m == 7) return max(b, s);
    if (m == 8) return min(vec3(1.0), b/max(1.0 - s, 1e-4));
    if (m == 9) return 1.0 - min(vec3(1.0), (1.0 - b)/max(s, 1e-4));
    if (m == 10) return min(vec3(1.0), b + s);
    if (m == 11) return abs(b - s);
    if (m == 12) return b + s - 2.0*b*s;
    return s;
  }
  void main(){
    vec2 tc = gl_FragCoord.xy/uRes;
    vec4 B = texture(uBase, tc), S = texture(uLayer, tc);
    float a = S.a*uOpacity;
    if (uKey != 0){
      float k = uKey == 1 ? a : 1.0 - a;
      o = uTransparent > 0.5 ? vec4(B.rgb, B.a*k) : vec4(mix(uBg, B.rgb, k*B.a), 1.0);
      return;
    }
    vec3 bc = clamp(B.rgb, 0.0, 1.0);
    vec3 c = mix(S.rgb, blendc(bc, S.rgb, uMode), B.a);    // blend only where there's something below
    float oa = a + B.a*(1.0 - a);
    o = vec4((c*a + B.rgb*B.a*(1.0 - a))/max(oa, 1e-5), oa);
  }`;
  // ── Present: copies the finished image to the screen (flipped for read-back when asked) ──
  const FS_PRESENT = COMMON + `
  uniform sampler2D uSrc; uniform vec2 uRes; uniform float uFlip;
  void main(){ vec2 tc = gl_FragCoord.xy/uRes; if (uFlip > 0.5) tc.y = 1.0 - tc.y; o = texture(uSrc, tc); }`;

  // ── Warp ──
  const FS_WARP = COMMON + `
  uniform sampler2D uSrc; uniform sampler2D uGrid; uniform vec2 uRes; uniform float uAspect;
  uniform int uMode; uniform int uPinCount; uniform vec4 uPins[16]; uniform vec2 uPinRS[16];
  void main(){
    vec2 tc = gl_FragCoord.xy/uRes; vec2 uv = vec2(tc.x, 1.0 - tc.y);
    vec2 disp = vec2(0.0);
    if (uMode == 0){
      vec2 gs = vec2(textureSize(uGrid, 0));
      vec2 g = uv*(gs - 1.0)/gs + 0.5/gs;
      disp = texture(uGrid, g).xy;
    } else {
      for (int i = 0; i < 16; i++){
        if (i >= uPinCount) break;
        vec4 p = uPins[i]; vec2 dst = p.xy + p.zw;
        vec2 dd = uv - dst; dd.x *= uAspect;
        float s = length(dd)/max(uPinRS[i].x, 1e-3);
        float f = s < 1.0 ? (1.0 - s*s)*(1.0 - s*s) : 0.0;
        disp += p.zw*f*uPinRS[i].y;
      }
    }
    vec2 suv = uv - disp;
    o = texture(uSrc, vec2(suv.x, 1.0 - suv.y));
  }`;

  // ── Separable blur (9 taps, linear filtered) ──
  const FS_BLUR = COMMON + `
  uniform sampler2D uSrc; uniform vec2 uRes; uniform vec2 uDir; uniform float uRadius;
  void main(){
    vec2 tc = gl_FragCoord.xy/uRes;
    vec2 stepv = uDir * uRadius * vec2(uRes.y/uRes.x, 1.0) / 4.0;
    float wts[5] = float[5](0.2270270, 0.1945946, 0.1216216, 0.0540540, 0.0162162);
    vec4 c = texture(uSrc, tc)*wts[0];
    for (int i = 1; i < 5; i++){
      c += texture(uSrc, tc + stepv*float(i))*wts[i];
      c += texture(uSrc, tc - stepv*float(i))*wts[i];
    }
    o = c;
  }`;

  // ── Glow threshold ──
  const FS_THRESH = COMMON + `
  uniform sampler2D uSrc; uniform vec2 uRes; uniform float uTh; uniform float uKnee;
  void main(){
    vec4 c = texture(uSrc, gl_FragCoord.xy/uRes);
    float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
    float k = smoothstep(uTh - uKnee, uTh + uKnee, l);
    o = vec4(c.rgb*k, 1.0);
  }`;

  // ── Composite ──
  const FS_COMP = COMMON + `
  uniform sampler2D uBase; uniform sampler2D uGlow; uniform vec2 uRes; uniform float uAspect;
  uniform float uFlip; uniform float uGlowOn; uniform float uGlowGain; uniform vec3 uTint;
  uniform vec3 uAdj; uniform float uContrast; uniform float uBands; uniform float uVig; uniform float uFloor;
  uniform float uGrainOn; uniform vec4 uGrainA; uniform vec4 uGrainB; uniform float uDitherSeed;
  float hu(vec2 p){
    uvec2 q = uvec2(ivec2(p) + 65536);
    uint h = (q.x * 1597334677u) ^ (q.y * 3812015801u);
    h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; h ^= h >> 16;
    return float(h) * (1.0/4294967296.0);
  }
  float vnoise(vec2 p, float bite){
    vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0 - 2.0*f);
    float a = hu(i), b = hu(i+vec2(1,0)), c = hu(i+vec2(0,1)), d = hu(i+vec2(1,1));
    return mix(mix(mix(a,b,u.x), mix(c,d,u.x), u.y), a, bite);
  }
  float fbm(vec2 p, float rough, float bite){
    float v = 0.0, amp = 1.0, tot = 0.0;
    for (int k = 0; k < 4; k++){ v += vnoise(p, bite)*amp; tot += amp; amp *= rough; p = p*2.03 + 17.1; }
    return v/tot;
  }
  void main(){
    vec2 fc = gl_FragCoord.xy;
    vec2 tc = fc/uRes; if (uFlip > 0.5) tc.y = 1.0 - tc.y;
    vec2 uv = vec2(tc.x, 1.0 - tc.y);
    vec4 base = texture(uBase, tc);
    vec3 c = base.rgb;
    if (uGlowOn > 0.5) c += texture(uGlow, tc).rgb*uGlowGain*uTint;
    if (uAdj.x != 0.0 || uAdj.y != 1.0 || uAdj.z != 0.0){
      vec3 lab = lin2lab(srgb2lin(c));
      float ch = length(lab.yz)*uAdj.y; float hh = atan(lab.z, lab.y) + uAdj.x;
      lab = vec3(clamp(lab.x + uAdj.z, 0.0, 1.0), ch*cos(hh), ch*sin(hh));
      c = lin2srgb(lab2lin(lab));
    }
    c = (c - 0.5)*uContrast + 0.5;
    if (uBands > 1.5) c = clamp(floor(clamp(c, 0.0, 0.9999)*uBands)/(uBands - 1.0), 0.0, 1.0);
    if (uVig > 0.0){
      vec2 v = (uv - 0.5)*vec2(uAspect, 1.0); float r = length(v)/length(vec2(uAspect, 1.0)*0.5);
      c *= 1.0 - uVig*r*r;
    }
    c = clamp(c, 0.0, 1.0);
    if (uFloor > 0.0) c = uFloor + c*(1.0 - uFloor);
    if (uGrainOn > 0.5 && uGrainA.x > 0.0){
      // A: amount, size, rough, color   B: resp, bite, seed, refHeight
      // grain cell in output px; below 1 px (small previews) keep 1 px and lower the strength,
      // which is what averaging the finer grain would look like
      float cellTrue = max(uGrainA.y, 0.05)*uGrainB.w/1080.0;
      float cell = max(cellTrue, 1.0);
      float amtScale = cellTrue < 1.0 ? max(cellTrue, 0.3) : 1.0;
      vec2 p = fc/cell + vec2(uGrainB.z*13.71, uGrainB.z*7.33);
      float n = fbm(p, uGrainA.z, uGrainB.y);
      vec3 nc = vec3(fbm(p + 31.7, uGrainA.z, uGrainB.y), fbm(p + 67.1, uGrainA.z, uGrainB.y), fbm(p + 97.3, uGrainA.z, uGrainB.y));
      vec3 g = (mix(vec3(n), nc, uGrainA.w) - 0.5)*2.4;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float wgt = mix(1.0, 4.0*l*(1.0 - l)*1.15, uGrainB.x);
      c += g*uGrainA.x*wgt*amtScale;
    }
    c += (h21(fc + uDitherSeed) - 0.5)/255.0;
    o = vec4(clamp(c, 0.0, 1.0), base.a);
  }`;

  function create(canvas, opts = {}) {
    const gl = canvas.getContext('webgl2', {
      antialias: false, alpha: true, premultipliedAlpha: false,
      preserveDrawingBuffer: !!opts.preserve, powerPreference: 'high-performance'
    });
    if (!gl) return null;
    const floatOK = !!gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('OES_texture_float_linear');
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const maxRb = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
    const maxVp = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const maxSize = Math.min(maxTex, maxRb, maxVp[0], maxVp[1]);

    function compile(type, src) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    const vs = compile(gl.VERTEX_SHADER, VS);
    function program(fs) {
      const p = gl.createProgram();
      gl.attachShader(p, vs); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); const nm = info.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, info.name); }
      return { p, u };
    }
    const P = { grad: program(FS_GRAD), warp: program(FS_WARP), liquid: program(FS_LIQUID), bars: program(FS_BARS), shimmer: program(FS_SHIMMER), layer: program(FS_LAYER), present: program(FS_PRESENT), blur: program(FS_BLUR), thresh: program(FS_THRESH), comp: program(FS_COMP) };
    const vao = gl.createVertexArray();

    function dataTex(w, h) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    const ptsTex = dataTex(8, 16), vertTex = dataTex(16, 16);
    const ptsData = new Float32Array(8 * 16 * 4), vertData = new Float32Array(16 * 16 * 4);
    const layerTexs = [];
    function layerTex(i) {
      if (!layerTexs[i]) {
        const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        layerTexs[i] = t;
      }
      return layerTexs[i];
    }
    const gridTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, gridTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const targets = {};
    function target(name, w, h) {
      w = Math.max(1, w | 0); h = Math.max(1, h | 0);
      let t = targets[name];
      if (t && t.w === w && t.h === h) return t;
      if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
      gl.activeTexture(gl.TEXTURE7); // scratch unit: never disturb the units a pass samples from
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      if (floatOK) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('The GPU could not make a ' + w + '×' + h + ' buffer.');
      gl.bindTexture(gl.TEXTURE_2D, null);
      t = targets[name] = { tex, fb, w, h };
      return t;
    }
    function freeTargets() {
      for (const k in targets) { gl.deleteTexture(targets[k].tex); gl.deleteFramebuffer(targets[k].fb); delete targets[k]; }
    }
    function bindTex(unit, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }
    function draw(fb, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); }

    /* Blur amount 0–5. Up to 1 it matches the original spec exactly (2 + round(2a) passes,
       radius 0.0015 + a^1.5·0.009, ×1.65 per pass). Above 1 the total spread keeps growing
       (∝ a^1.1) while the pass count is capped at 6. */
    const rms = n => Math.sqrt(Array.from({ length: n }, (_, i) => Math.pow(1.65, 2 * i)).reduce((s, v) => s + v, 0));
    function blurPlan(a) {
      a = Math.max(0, Math.min(5, a));
      if (a <= 1) return { passes: 2 + Math.round(a * 2), r0: 0.0015 + Math.pow(a, 1.5) * 0.009 };
      const total1 = (0.0015 + 0.009) * rms(4), passes = Math.min(6, 2 + Math.round(a * 2));
      return { passes, r0: total1 * Math.pow(a, 1.1) / rms(passes) };
    }
    function blurChain(srcTex, w, h, passes, radius, grow, nameA, nameB) {
      const A = target(nameA, w, h), B = target(nameB, w, h);
      gl.useProgram(P.blur.p); const u = P.blur.u;
      gl.uniform1i(u.uSrc, 0); gl.uniform2f(u.uRes, w, h);
      let src = srcTex, r = radius;
      for (let i = 0; i < passes; i++) {
        gl.uniform1f(u.uRadius, r);
        bindTex(0, src); gl.uniform2f(u.uDir, 1, 0); draw(A.fb, w, h);
        bindTex(0, A.tex); gl.uniform2f(u.uDir, 0, 1); draw(B.fb, w, h);
        src = B.tex; r *= grow;
      }
      return B.tex;
    }

    /* frame: { points:[{x,y,sx,sy,rot,falloff,opacity,shape,blend,round,sides,star,fill,gAngle,gHard,labA,labB,verts,inr}],
         bgLab, transparent, blendPow, aspect, warp, blur, glow, adj, contrast, bands, vignette, floor, grain, grainSeed } */
    function render(f, w, h, o = {}) {
      w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
      gl.bindVertexArray(vao);
      gl.disable(gl.BLEND);
      // upload point data
      ptsData.fill(0); vertData.fill(0);
      const n = Math.min(16, f.points.length);
      for (let i = 0; i < n; i++) {
        const p = f.points[i], b = i * 32;
        ptsData.set([p.x, p.y, p.sx, p.sy, p.rot, p.falloff, p.opacity, p.shape, p.blend, p.round, p.sides, p.star,
          p.fill, p.gAngle, p.gHard, p.on ? 1 : 0, p.labA[0], p.labA[1], p.labA[2], p.inr || 0.3,
          p.labB[0], p.labB[1], p.labB[2], p.verts ? p.verts.length : 0], b);
        if (p.verts) p.verts.forEach((v, k) => { vertData[(i * 16 + k) * 4] = v[0]; vertData[(i * 16 + k) * 4 + 1] = v[1]; });
      }
      bindTex(0, ptsTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 8, 16, gl.RGBA, gl.FLOAT, ptsData);
      bindTex(1, vertTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 16, 16, gl.RGBA, gl.FLOAT, vertData);

      const G = target('grad', w, h);
      gl.useProgram(P.grad.p); let u = P.grad.u;
      gl.uniform1i(u.uPts, 0); gl.uniform1i(u.uVerts, 1); gl.uniform1i(u.uCount, n);
      gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uAspect, f.aspect); gl.uniform1f(u.uBlendPow, f.blendPow); gl.uniform1f(u.uMagnet, f.magnet || 0);
      gl.uniform3fv(u.uBgLab, f.bgLab); gl.uniform1f(u.uTransparent, f.transparent ? 1 : 0); gl.uniform1f(u.uSeed, (f.grainSeed || 0) * 0.37);
      draw(G.fb, w, h);
      let baseTex = G.tex;

      if (f.warp && f.warp.on) {
        const W = target('warp', w, h);
        gl.useProgram(P.warp.p); u = P.warp.u;
        gl.uniform1i(u.uSrc, 0); gl.uniform1i(u.uGrid, 2); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uAspect, f.aspect);
        gl.uniform1i(u.uMode, f.warp.mode === 'pins' ? 1 : 0);
        if (f.warp.mode === 'pins') {
          const pins = f.warp.pins.slice(0, 16), a = new Float32Array(64), rs = new Float32Array(32);
          pins.forEach((p, i) => { a.set([p.ox, p.oy, p.dx, p.dy], i * 4); rs.set([p.radius, p.strength], i * 2); });
          gl.uniform1i(u.uPinCount, pins.length); gl.uniform4fv(u.uPins, a); gl.uniform2fv(u.uPinRS, rs);
        } else {
          const N = f.warp.gridLines, d = new Float32Array(N * N * 4);
          f.warp.gridPoints.forEach((g, i) => { d[i * 4] = g.dx; d[i * 4 + 1] = g.dy; });
          bindTex(2, gridTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, N, 0, gl.RGBA, gl.FLOAT, d);
          gl.uniform1i(u.uPinCount, 0);
        }
        bindTex(0, baseTex); draw(W.fb, w, h); baseTex = W.tex;
      }
      if (f.liquid && f.liquid.on && f.liquid.amount > 0) {
        const T = target('liquid', w, h), L = f.liquid;
        gl.useProgram(P.liquid.p); u = P.liquid.u;
        gl.uniform1i(u.uSrc, 0); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uAspect, f.aspect);
        gl.uniform4f(u.uL1, L.amount, L.scale, L.angle * Math.PI / 180, L.stretch);
        gl.uniform4f(u.uL2, L.detail, L.shine, L.phase || 0, (L.seed % 97) * 0.731);
        bindTex(0, baseTex); draw(T.fb, w, h); baseTex = T.tex;
      }
      if (f.blur && f.blur.on) {
        const p = blurPlan(f.blur.amount);
        // past 1, render the chain at quarter size: smoother at big radii and much faster
        const div = f.blur.amount > 1 ? 4 : 2;
        baseTex = blurChain(baseTex, Math.ceil(w / div), Math.ceil(h / div), p.passes, p.r0, 1.65, 'blurA', 'blurB');
      }
      if (f.bars && f.bars.on) {
        const T = target('bars', w, h), B = f.bars;
        gl.useProgram(P.bars.p); u = P.bars.u;
        gl.uniform1i(u.uSrc, 0); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uAspect, f.aspect);
        gl.uniform4f(u.uB1, B.count, B.angle * Math.PI / 180, B.gap, B.soft);
        gl.uniform4f(u.uB2, B.depth, B.offsetNow != null ? B.offsetNow : B.offset, { off: 0, alt: 1, inside: 2, all: 3 }[B.mirror] || 0, B.gapDark);
        bindTex(0, baseTex); draw(T.fb, w, h); baseTex = T.tex;
      }
      if (f.shimmer && f.shimmer.on && f.shimmer.amount > 0) {
        const T = target('shimmer', w, h), S = f.shimmer;
        gl.useProgram(P.shimmer.p); u = P.shimmer.u;
        gl.uniform1i(u.uSrc, 0); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uAspect, f.aspect);
        gl.uniform4f(u.uS1, S.amount, S.angle * Math.PI / 180, S.width, S.soft);
        gl.uniform4f(u.uS2, S.phase || 0, S.spacing, S.sparkle, S.mask);
        gl.uniform3fv(u.uSTint, S.tintRgb || [1, 1, 1]);
        bindTex(0, baseTex); draw(T.fb, w, h); baseTex = T.tex;
      }
      let glowTex = null;
      if (f.glow && f.glow.on) {
        const gw = Math.ceil(w / 4), gh = Math.ceil(h / 4), T = target('glowT', gw, gh);
        gl.useProgram(P.thresh.p); u = P.thresh.u;
        gl.uniform1i(u.uSrc, 0); gl.uniform2f(u.uRes, gw, gh); gl.uniform1f(u.uTh, f.glow.threshold); gl.uniform1f(u.uKnee, Math.max(0.001, f.glow.knee));
        bindTex(0, baseTex); draw(T.fb, gw, gh);
        glowTex = blurChain(T.tex, gw, gh, 4, Math.max(0.004, f.glow.radius * 0.05), 1.65, 'glowA', 'glowB');
      }
      // composite
      gl.useProgram(P.comp.p); u = P.comp.u;
      gl.uniform1i(u.uBase, 0); gl.uniform1i(u.uGlow, 1);
      bindTex(0, baseTex); bindTex(1, glowTex || baseTex);
      gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uAspect, f.aspect); gl.uniform1f(u.uFlip, o.flip ? 1 : 0);
      gl.uniform1f(u.uGlowOn, glowTex ? 1 : 0);
      if (glowTex) { gl.uniform1f(u.uGlowGain, f.glow.intensity * (1 + 6 * f.glow.radius)); gl.uniform3fv(u.uTint, f.glow.tintRgb); }
      else gl.uniform3f(u.uTint, 1, 1, 1);
      gl.uniform3f(u.uAdj, f.adj.h * Math.PI / 180, f.adj.s, f.adj.l);
      gl.uniform1f(u.uContrast, f.contrast); gl.uniform1f(u.uBands, f.bands && f.bands.on ? f.bands.steps : 0);
      gl.uniform1f(u.uVig, f.vignette); gl.uniform1f(u.uFloor, f.floor || 0);
      const gr = f.grain;
      gl.uniform1f(u.uGrainOn, gr && gr.on ? 1 : 0);
      if (gr) {
        gl.uniform4f(u.uGrainA, gr.amount, gr.size, gr.rough, gr.color);
        gl.uniform4f(u.uGrainB, gr.resp, gr.bite, (gr.seed + (f.grainSeed || 0) * 7.13) % 1000, o.refHeight || h);
      }
      gl.uniform1f(u.uDitherSeed, ((f.grainSeed || 0) * 3.1) % 100);
      const layers = (f.layers || []).filter(L => L.on && (L.opacity > 0 || L.key !== 'none'));
      if (!layers.length || typeof GL_LAYERS === 'undefined') {
        if (o.toTarget) { const O = target('out8', w, h); draw(O.fb, w, h); return O; }
        draw(null, w, h); return;
      }
      // with layers: composite (unflipped) into a buffer, lay each layer on top, then present
      gl.uniform1f(u.uFlip, 0);
      let cur = target('layA', w, h), nxt = target('layB', w, h);
      draw(cur.fb, w, h);
      const MODE = { normal: 0, multiply: 1, screen: 2, overlay: 3, soft: 4, hard: 5, darken: 6, lighten: 7, dodge: 8, burn: 9, add: 10, difference: 11, exclusion: 12 };
      gl.useProgram(P.layer.p); u = P.layer.u;
      gl.uniform1i(u.uBase, 0); gl.uniform1i(u.uLayer, 1); gl.uniform2f(u.uRes, w, h);
      gl.uniform3fv(u.uBg, f.bgRgb || [0, 0, 0]); gl.uniform1f(u.uTransparent, f.transparent ? 1 : 0);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      layers.forEach((L, i) => {
        const cv = GL_LAYERS.raster(L, w, h, f.t || 0, !!f.motion, f.loop || 1);
        bindTex(1, layerTex(i)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
        gl.uniform1i(u.uMode, MODE[L.blend] || 0); gl.uniform1i(u.uKey, L.key === 'stencil' ? 1 : L.key === 'knockout' ? 2 : 0); gl.uniform1f(u.uOpacity, L.opacity);
        bindTex(0, cur.tex); draw(nxt.fb, w, h);
        const tmp = cur; cur = nxt; nxt = tmp;
      });
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.useProgram(P.present.p); u = P.present.u;
      gl.uniform1i(u.uSrc, 0); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uFlip, o.flip ? 1 : 0);
      bindTex(0, cur.tex);
      if (o.toTarget) { const O = target('out8', w, h); draw(O.fb, w, h); return O; }
      draw(null, w, h);
    }

    function readPixels(w, h) {
      const px = new Uint8Array(w * h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    }
    return { gl, canvas, floatOK, maxSize, render, readPixels, freeTargets };
  }
  return { create };
})();
