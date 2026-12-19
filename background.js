// Based on Inigo Quilez's domain-warped FBM (https://iquilezles.org/articles/warp/), flowing in one
// wind direction (each warp layer drifts at its own rate) with a page-scroll offset.
// The wind is a proxy the mouse pushes: cursor motion accelerates it, and it eases
// back to the resting wind when the cursor stops. Add ?debug to the URL for controls.
(function () {
  const container = document.getElementById('background-container');
  if (!container) return;

  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  // The shader is GLSL ES 3.00, so WebGL2 is required. Without it the CSS gradient shows instead.
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) {
    container.removeChild(canvas);
    return;
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Render scale relative to CSS pixels. The pattern is soft, so half resolution looks the
  // same once the browser upscales it, at a quarter of the cost.
  const RENDER_SCALE = 0.5;

  // Render pipeline
  const vertSrc = `#version 300 es
precision mediump float;
layout(location=0) in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = 0.5 * (a_position + 1.0);
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

  const fragSrc = `#version 300 es
precision mediump float;
in vec2 v_uv;
out vec4 fragColor;
uniform vec2 iResolution;
uniform float iTime;
uniform vec2 iFlow; // accumulated wind offset (direction x distance travelled)
uniform vec4 iStreak[6];   // stroke voices: xy = line start, zw = line end (screen space)
uniform vec4 iStreakP[6];  // xy = push along the line, z = falloff radius
uniform vec4 iBurst[4];    // click bursts: xy = centre, z = outward push, w = radius
uniform int iStreakCount;  // active entries in iStreak/iStreakP
uniform int iBurstCount;   // active entries in iBurst
uniform float iScroll;
uniform vec3 iPalette[5];

const mat2 m = mat2( 0.8,  0.01, -0.3,  0.5 );

float noise( in vec2 p )
{
	return sin(p.x)*sin(p.y);
}

float fbm4( vec2 p )
{
    float f = 0.0;
    f += 0.5000*noise( p ); p = m*p*2.02;
    f += 0.2500*noise( p ); p = m*p*2.03;
    f += 0.1250*noise( p ); p = m*p*2.01;
    f += 0.0625*noise( p );
    return f*1.06667;
}

float fbm6( vec2 p )
{
    float f = 0.0;
    f += 0.500000*(0.5+0.5*noise( p )); p = m*p*2.02;
    f += 0.250000*(0.5+0.5*noise( p )); p = m*p*2.03;
    f += 0.125000*(0.5+0.5*noise( p )); p = m*p*2.01;
    f += 0.062500*(0.5+0.5*noise( p )); p = m*p*2.04;
    f += 0.031250*(0.5+0.5*noise( p )); p = m*p*2.01;
    f += 0.015625*(0.5+0.5*noise( p ));
    return f*1.03226;
}

vec2 fbm4_2( vec2 p )
{
    return vec2(fbm4(p), fbm4(p+vec2(7.8)));
}

vec2 fbm6_2( vec2 p )
{
    return vec2(fbm6(p+vec2(16.8)), fbm6(p+vec2(11.5)));
}

// Local flow offset at screen point p, added to the wind: strokes push the fluid along
// their line, clicks push it outwards. Both fade over time (driven from JS).
vec2 localFlow( vec2 p )
{
  vec2 off = vec2(0.0);
  for (int i = 0; i < 6; i++) {
    if (i >= iStreakCount) break;
    vec4 s = iStreak[i];
    vec4 k = iStreakP[i];
    vec2 pa = p - s.xy, ba = s.zw - s.xy;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    vec2 d = pa - ba*h;
    float w = inversesqrt(1.0 + dot(d, d) / (k.z*k.z)); // wide falloff with a long tail
    off += k.xy * (w*w*w);
  }
  vec2 burst = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    if (i >= iBurstCount) break;
    vec4 b = iBurst[i];
    vec2 d = p - b.xy;
    float r = length(d);
    burst += b.z * (d / (r + 0.05)) * exp(-r*r / (b.w*b.w));
  }
  // Soft cap: overlapping bursts saturate instead of adding up to a torn, glitchy patch.
  const float BURST_CAP = 0.4;
  burst *= inversesqrt(1.0 + dot(burst, burst) / (BURST_CAP*BURST_CAP));
  return off + burst;
}

float func( vec2 q, vec2 flowOff, out vec4 ron )
{
  q += 0.03*sin( vec2(0.27,0.23)*iTime + length(q)*vec2(4.1,4.3));

  // Wind: the layers drift downwind at different rates, so they slide past each other.
	vec2 o = fbm4_2( 0.9*(q - 0.6*flowOff) );

  o += 0.04*sin( vec2(0.12,0.14)*iTime + length(o));

  vec2 n = fbm6_2( 3.0*o );

	ron = vec4( o, n );

  float f = 0.5 + 0.5*fbm4( 1.8*(q - 1.4*flowOff) + 6.0*n );

  return mix( f, f*f*f*3.5, f*abs(n.x) );
}

void main() {
    vec2 fragCoord = v_uv * iResolution;
    
    vec2 p = (2.0*fragCoord - iResolution.xy) / iResolution.y;
    vec2 flowOff = iFlow + localFlow(p); // local effects live in screen space
    p.y += (iScroll - 0.5) * 3.0; // scroll offset
    float e = 2.0 / iResolution.y;

    vec4 on = vec4(0.0);
    float f = func(p, flowOff, on);

    vec3 col = vec3(0.0);
    col = mix( iPalette[0], iPalette[1], f );
    col = mix( col, iPalette[2], dot(on.zw,on.zw) );
    col = mix( col, iPalette[3], 0.2 + 0.5*on.y*on.y );
    col = mix( col, iPalette[4], 0.5*smoothstep(1.2,1.3,abs(on.z)+abs(on.w)) );
    col = clamp( col*f*2.0, 0.0, 1.0 );

#if 1
    // gpu derivatives - bad quality, but fast
	  vec3 nor = normalize( vec3( dFdx(f)*iResolution.x, 6.0, dFdy(f)*iResolution.y ) );
#else    
    // manual derivatives - better quality, but slower
    vec4 kk;
 	  vec3 nor = normalize( vec3( func(p+vec2(e,0.0),flowOff,kk)-f, 
                                2.0*e,
                                func(p+vec2(0.0,e),flowOff,kk)-f ) );
#endif

    vec3 lig = normalize( vec3( 0.9, 0.2, -0.4 ) );
    float dif = clamp( 0.3+0.7*dot( nor, lig ), 0.0, 1.0 );
    vec3 lin = vec3(0.70,0.90,0.95)*(nor.y*0.5+0.5) + vec3(0.15,0.10,0.05)*dif;
    col *= 1.2*lin;
    col = 1.0 - col;
    col = 1.1*col*col;

    fragColor = vec4( col*0.35, 1.0 );
}
`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  const vs = compile(gl.VERTEX_SHADER, vertSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  const prog = gl.createProgram();
  if (vs && fs) {
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
  }
  if (!vs || !fs || !gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    if (vs && fs) console.error('Program link error:', gl.getProgramInfoLog(prog));
    container.removeChild(canvas);
    return;
  }

  // Buffer setup
  const quadVerts = new Float32Array([-1, -1, 3, -1, -1, 3]);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.bindVertexArray(null);

  // Shader uniforms
  const uResolution = gl.getUniformLocation(prog, 'iResolution');
  const uTime = gl.getUniformLocation(prog, 'iTime');
  const uFlow = gl.getUniformLocation(prog, 'iFlow');
  const uStreak = gl.getUniformLocation(prog, 'iStreak');
  const uStreakP = gl.getUniformLocation(prog, 'iStreakP');
  const uBurst = gl.getUniformLocation(prog, 'iBurst');
  const uStreakCount = gl.getUniformLocation(prog, 'iStreakCount');
  const uBurstCount = gl.getUniformLocation(prog, 'iBurstCount');
  const uScroll = gl.getUniformLocation(prog, 'iScroll');
  const uPalette = gl.getUniformLocation(prog, 'iPalette');

  const timeScale = 5.0;

  // Resting wind: direction in degrees (0 = right, 90 = up) and speed in shader units
  // per second. push = how strongly cursor motion accelerates the wind, settle = how
  // fast it eases back to rest (1/s), max = top wind speed.
  const wind = { angle: 30, speed: 0.08, push: 0.5, settle: 0.7, max: 0.6,
                 streak: 1.2, spread: 0.5, burst: 0.35 }; // stroke push, stroke falloff radius, click burst
  // The wind proxy (velocity, shader units/s) and the offset it has carried the pattern.
  // The offset is accumulated, so direction changes turn the flow smoothly.
  const windVel = [0, 0];
  const flow = [0, 0];

  // Cursor motion since the last frame, in shader units (y up, screen height = 2).
  const cursorMove = [0, 0];
  const cursorVel = [0, 0];
  let lastPointer = null;
  window.addEventListener('pointermove', (e) => {
    if (onDebugPanel(e)) { lastPointer = null; return; }
    if (lastPointer) {
      const h = Math.max(1, window.innerHeight);
      cursorMove[0] += (e.clientX - lastPointer[0]) * 2 / h;
      cursorMove[1] -= (e.clientY - lastPointer[1]) * 2 / h;
    }
    lastPointer = [e.clientX, e.clientY];
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { lastPointer = null; hasRaw = false; });

  // Pointer position in shader screen space (y up, screen height = 2, origin at centre).
  function toShader(e) {
    const r = canvas.getBoundingClientRect();
    const h = Math.max(1, r.height);
    return [(e.clientX - r.left - r.width / 2) * 2 / h, -(e.clientY - r.top - h / 2) * 2 / h];
  }

  // Stroke voices. Mouse movement is smoothed to remove jitter, then split into straight
  // lines: a line keeps growing while the path stays straight (within LINE_TOL), and is
  // released when the path bends or the cursor pauses. Each line is a voice, like a
  // note in a DAW: it attacks while held, then fades out on release. Up to MAX_STREAKS
  // play at once; a new line steals the quietest voice when they are all in use.
  // Strokes are kept few and broad: heavy smoothing and a loose straightness test average
  // small wiggles into long lines, and when every voice is busy the current line just
  // keeps growing. Fewer, wider voices look more fluid and cost less per pixel.
  const MAX_STREAKS = 6, MAX_BURSTS = 4; // must match iStreak/iBurst sizes in the shader
  const SMOOTH = 8;          // cursor smoothing rate (1/s); lower averages out more wiggle
  const LINE_TOL = 0.12;     // how far the path may stray from a straight line (shader units)
  const PAUSE = 0.12;        // seconds without movement that release the line
  const ATTACK = 0.12, RELEASE = 1.4; // seconds
  const voices = []; // { ax, ay, bx, by, dx, dy, speed, env, held, t }
  const bursts = []; // { x, y, age }
  let raw = [0, 0], hasRaw = false;
  let sm = null;      // smoothed cursor
  let stroke = null;  // { voice, samples: [[x, y]], start, lastMove }
  const onDebugPanel = (e) => e.target instanceof Element && !!e.target.closest('[data-bg-debug]');
  window.addEventListener('pointermove', (e) => { if (!onDebugPanel(e)) { raw = toShader(e); hasRaw = true; } }, { passive: true });

  function newVoice(x, y, now) {
    let v;
    if (voices.length < MAX_STREAKS) { v = {}; voices.push(v); }
    else {
      // Only steal a voice that has almost faded, so nothing visibly pops off.
      v = voices.filter(q => !q.held && q.env < 0.08).reduce((a, b) => (a && a.env < b.env ? a : b), null);
      if (!v) return null;
    }
    Object.assign(v, { ax: x, ay: y, bx: x, by: y, dx: 0, dy: 0, speed: 0, env: 0, held: true, t: now, px: 0, py: 0 });
    return v;
  }

  function endStroke() {
    if (stroke) stroke.voice.held = false;
    stroke = null;
  }

  function updateStrokes(dt, now) {
    if (!hasRaw) { endStroke(); finishVoices(dt); return; }
    if (!sm) sm = raw.slice();
    const prev = sm.slice();
    const k = 1 - Math.exp(-dt * SMOOTH);
    sm[0] += (raw[0] - sm[0]) * k;
    sm[1] += (raw[1] - sm[1]) * k;
    const moved = Math.hypot(sm[0] - prev[0], sm[1] - prev[1]) > 0.0015;

    if (moved) {
      if (!stroke) {
        const v0 = newVoice(prev[0], prev[1], now);
        if (!v0) return finishVoices(dt);
        stroke = { voice: v0, samples: [prev.slice()], start: now, lastMove: now };
      }
      const st = stroke, v = st.voice, a = st.samples[0];
      // Would the path so far still fit a straight line from its start to here?
      const lx = sm[0] - a[0], ly = sm[1] - a[1], ll = Math.hypot(lx, ly) || 1;
      let dev = 0;
      for (const q of st.samples) dev = Math.max(dev, Math.abs((q[0] - a[0]) * ly - (q[1] - a[1]) * lx) / ll);
      if (dev > LINE_TOL) {
        // Bent: release this line at its last point and start a new one from there
        // (if every voice is still sounding, the current line just carries on).
        const last = st.samples[st.samples.length - 1];
        const nv = newVoice(last[0], last[1], now);
        if (nv) {
          endStroke();
          stroke = { voice: nv, samples: [last.slice()], start: now, lastMove: now };
        }
      }
      const cur = stroke, cv = cur.voice, c0 = cur.samples[0];
      const last = cur.samples[cur.samples.length - 1];
      if (Math.hypot(sm[0] - last[0], sm[1] - last[1]) > 0.01) {
        cur.samples.push(sm.slice());
        if (cur.samples.length > 48) cur.samples.splice(1, 1);
      }
      cv.bx = sm[0]; cv.by = sm[1];
      const len = Math.hypot(cv.bx - c0[0], cv.by - c0[1]);
      if (len > 0.03) { cv.dx = (cv.bx - c0[0]) / len; cv.dy = (cv.by - c0[1]) / len; }
      cv.speed = len / Math.max(now - cur.start, 0.05);
      cur.lastMove = now;
    } else if (stroke && now - stroke.lastMove > PAUSE) {
      endStroke();
    }

    finishVoices(dt);
  }

  // Envelopes, plus a smoothed push per voice so it never snaps to a new value.
  function finishVoices(dt) {
    const ks = 1 - Math.exp(-dt / 0.15);
    for (let i = voices.length - 1; i >= 0; i--) {
      const v = voices[i];
      const target = Math.min(v.speed, 2.5) * v.env * wind.streak * 0.15;
      v.px += (v.dx * target - v.px) * ks;
      v.py += (v.dy * target - v.py) * ks;
      if (v.held) v.env += (1 - v.env) * (1 - Math.exp(-dt / ATTACK));
      else { v.env *= Math.exp(-dt / RELEASE); if (v.env < 0.01) voices.splice(i, 1); }
    }
  }

  // Bursts: a click pushes the fluid outwards in an expanding ring that fades.
  // Shoots out fast, expands, and fades; strength and start radius vary per burst.
  const burstAmt = (b) => (1 - Math.exp(-b.age * 10)) * Math.exp(-b.age * 0.9) * b.damp * b.gain;
  const burstRadius = (b) => b.r0 + 0.6 * Math.sqrt(b.age);
  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || onDebugPanel(e)) return;
    const p = toShader(e);
    // Clicking where bursts are still going (spamming) adds a weaker, wider burst
    // instead of stacking full-strength ones, so the force spreads out rather than piling up.
    let crowd = 0;
    for (const b of bursts) {
      const r = burstRadius(b), dx = p[0] - b.x, dy = p[1] - b.y;
      crowd += Math.exp(-(dx * dx + dy * dy) / (r * r)) * Math.max(burstAmt(b), b.age < 0.1 ? b.gain : 0);
    }
    if (bursts.length >= MAX_BURSTS) bursts.shift();
    bursts.push({ x: p[0], y: p[1], age: 0, damp: 1, gain: 1 / (1 + 2 * crowd), r0: 0.15 + 0.35 * Math.min(crowd, 1.5) });
  }, { passive: true });

  const streakData = new Float32Array(MAX_STREAKS * 4);
  let clock = 0;
  const streakPush = new Float32Array(MAX_STREAKS * 4);
  const burstData = new Float32Array(MAX_BURSTS * 4);

  function updateLocal(dt) {
    clock += dt;
    updateStrokes(dt, clock);
    streakData.fill(0); streakPush.fill(0); burstData.fill(0);
    voices.forEach((v, i) => {
      // Push along the line (smoothed; scaled by stroke speed and the envelope).
      streakData.set([v.ax, v.ay, v.bx, v.by], i * 4);
      streakPush.set([v.px, v.py, wind.spread, 0], i * 4);
    });
    for (let i = MAX_STREAKS * 4 - 2; i >= voices.length * 4; i -= 4) streakPush[i] = 1; // inert radius
    // Moving the cursor through a burst breaks it up: it fades faster the closer and
    // faster the cursor moves over it.
    const moving = Math.min(Math.hypot(cursorVel[0], cursorVel[1]) / 0.6, 1);
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      const radius = burstRadius(b);
      if (sm && moving > 0) {
        const dx = sm[0] - b.x, dy = sm[1] - b.y;
        const near = Math.exp(-(dx * dx + dy * dy) / (radius * radius));
        b.damp *= Math.exp(-dt * 4 * near * moving);
      }
      if (b.age > 4 || b.damp < 0.01) bursts.splice(i, 1);
    }
    bursts.forEach((b, i) => {
      burstData.set([b.x, b.y, burstAmt(b) * wind.burst, burstRadius(b)], i * 4);
    });
    for (let i = MAX_BURSTS * 4 - 1; i >= bursts.length * 4; i -= 4) burstData[i] = 1;
  }

  function updateWind(dt) {
    if (dt <= 0) return;
    // Cursor velocity, low-passed (pointer events arrive unevenly, which reads as jitter)
    // and clamped so a flick can't launch the wind.
    const k = 1 - Math.exp(-dt / 0.12);
    cursorVel[0] += (cursorMove[0] / dt - cursorVel[0]) * k;
    cursorVel[1] += (cursorMove[1] / dt - cursorVel[1]) * k;
    cursorMove[0] = cursorMove[1] = 0;
    let cvx = cursorVel[0], cvy = cursorVel[1];
    const cs = Math.hypot(cvx, cvy);
    if (cs > 3) { cvx *= 3 / cs; cvy *= 3 / cs; }

    // The cursor accelerates the wind; drag pulls it back towards the resting wind.
    const a = wind.angle * Math.PI / 180;
    const restX = Math.cos(a) * wind.speed, restY = Math.sin(a) * wind.speed;
    windVel[0] += (wind.push * cvx - wind.settle * (windVel[0] - restX)) * dt;
    windVel[1] += (wind.push * cvy - wind.settle * (windVel[1] - restY)) * dt;
    const ws = Math.hypot(windVel[0], windVel[1]);
    if (ws > wind.max) { windVel[0] *= wind.max / ws; windVel[1] *= wind.max / ws; }

    flow[0] += windVel[0] * dt;
    flow[1] += windVel[1] * dt;
  }

  const parallaxEffect = 0.15;

  const paletteIntensity = 0.85;
  const palettePeriod = 60.0;

  // Nicaragua-inspired (blues + white)
  const palNica = [
    0.05, 0.45, 0.85,   // bright blue
    0.40, 0.70, 1.00,   // lighter sky blue
    0.98, 0.98, 0.98,   // near-white center
    0.70, 0.85, 0.95,   // pale bluish tint
    0.02, 0.15, 0.40    // deep navy accent
  ];

  // Ireland-inspired (greens + white + orange)
  const palIrish = [
    0.06, 0.45, 0.16,   // deep green
    0.34, 0.66, 0.28,   // mid green
    0.98, 0.98, 0.98,   // near-white center
    1.00, 0.55, 0.08,   // warm orange
    0.90, 0.95, 0.80    // soft warm tint
  ];

  // Debug controls (?debug in the URL): resting wind, mouse response, live wind readout.
  if (/[?&]debug\b/.test(location.search)) {
    const panel = document.createElement('div');
    panel.dataset.bgDebug = '';
    panel.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:1000;padding:10px 12px;' +
      'background:rgba(0,0,0,0.75);color:#fff;font:12px system-ui,sans-serif;border-radius:8px;' +
      'display:grid;grid-template-columns:auto 140px 3.5em;gap:6px 8px;align-items:center';
    const row = (label, min, max, step, key) => {
      const name = document.createElement('label');
      name.textContent = label;
      const input = document.createElement('input');
      input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = wind[key];
      input.setAttribute('aria-label', label);
      const out = document.createElement('output');
      out.textContent = input.value;
      input.addEventListener('input', () => { wind[key] = parseFloat(input.value); out.textContent = input.value; });
      panel.append(name, input, out);
    };
    row('Rest direction (°)', 0, 360, 1, 'angle');
    row('Rest speed', 0, 0.4, 0.01, 'speed');
    row('Mouse push', 0, 2, 0.05, 'push');
    row('Settle rate', 0.1, 3, 0.05, 'settle');
    row('Max speed', 0.1, 1.5, 0.05, 'max');
    row('Stroke push', 0, 3, 0.05, 'streak');
    row('Stroke spread', 0.05, 1.5, 0.05, 'spread');
    row('Click burst', 0, 1, 0.01, 'burst');
    // Toggle the page content off to see the background on its own.
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = 'Hide UI';
    toggle.style.cssText = 'grid-column:1/-1;padding:4px 8px;font:inherit;cursor:pointer';
    let uiHidden = false;
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      uiHidden = !uiHidden;
      for (const el of document.body.children) {
        if (el !== panel && el !== container && el.tagName !== 'SCRIPT') el.style.visibility = uiHidden ? 'hidden' : '';
      }
      toggle.textContent = uiHidden ? 'Show UI' : 'Hide UI';
    });
    panel.appendChild(toggle);
    // Unlisted page with early (2014) projects, kept as a record.
    const archive = document.createElement('a');
    archive.href = 'archive.html?debug';
    archive.textContent = 'Old projects archive →';
    archive.style.cssText = 'grid-column:1/-1;color:#b1d4f1';
    panel.appendChild(archive);
    const live = document.createElement('div');
    live.style.cssText = 'grid-column:1/-1;opacity:0.8';
    panel.appendChild(live);
    document.body.appendChild(panel);
    setInterval(() => {
      const ang = (Math.atan2(windVel[1], windVel[0]) * 180 / Math.PI + 360) % 360;
      live.textContent = `Wind now: ${ang.toFixed(0)}° at ${Math.hypot(windVel[0], windVel[1]).toFixed(2)}`;
    }, 100);
  }

  function getScrollNormalized() {
    const scrollTop = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    const max = Math.max(1, document.body.scrollHeight - window.innerHeight);
    return Math.min(1, Math.max(0, scrollTop / max));
  }

  function resize() {
    const w = Math.max(1, Math.floor(container.clientWidth * RENDER_SCALE));
    const h = Math.max(1, Math.floor(container.clientHeight * RENDER_SCALE));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${container.clientWidth}px`;
      canvas.style.height = `${container.clientHeight}px`;
      gl.viewport(0, 0, w, h);
    }
  }

  // Render loop
  const palette = new Float32Array(15);
  const start = performance.now();
  let rafId = 0;

  function drawFrame(now, dt) {
    updateWind(dt);
    updateLocal(dt);
    const scrollNorm = getScrollNormalized();

    gl.useProgram(prog);
    gl.bindVertexArray(vao);

    gl.uniform2f(uResolution, canvas.width, canvas.height);
    gl.uniform1f(uTime, now * timeScale);
    gl.uniform2f(uFlow, flow[0], flow[1]);
    gl.uniform4fv(uStreak, streakData);
    gl.uniform4fv(uStreakP, streakPush);
    gl.uniform4fv(uBurst, burstData);
    gl.uniform1i(uStreakCount, voices.length);
    gl.uniform1i(uBurstCount, bursts.length);
    gl.uniform1f(uScroll, scrollNorm * -parallaxEffect);

    // Palette crossfade
    const t = 0.5 * (1 + Math.sin(now * 2 * Math.PI / palettePeriod));
    for (let i = 0; i < 15; i++) {
      palette[i] = palNica[i] * (1 - t) + palIrish[i] * t;
      palette[i] *= paletteIntensity;
      palette[i] = 1 - palette[i];
    }
    gl.uniform3fv(uPalette, palette);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindVertexArray(null);
    gl.useProgram(null);
  }

  let lastTime = -1;
  function loop() {
    const now = (performance.now() - start) / 1000;
    const dt = lastTime < 0 ? 0 : Math.min(now - lastTime, 0.1);
    lastTime = now;
    drawFrame(now, dt);
    rafId = requestAnimationFrame(loop);
  }

  // Animate unless the user prefers reduced motion (then draw a single still frame),
  // and stop rendering entirely while the tab is hidden.
  function update() {
    cancelAnimationFrame(rafId);
    rafId = 0;
    lastTime = -1;
    if (document.hidden) return;
    if (reduceMotion.matches) drawFrame(0, 0);
    else rafId = requestAnimationFrame(loop);
  }

  function onResize() {
    resize();
    if (reduceMotion.matches) drawFrame(0, 0);
  }

  window.addEventListener('resize', onResize);
  new ResizeObserver(onResize).observe(container);
  document.addEventListener('visibilitychange', update);
  reduceMotion.addEventListener('change', update);
  resize();
  update();
})();