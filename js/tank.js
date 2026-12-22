/* Живой аквариум: рыбы из js/fish.js плавают в WebGL. Наружу отдаёт window.Tank. */
(function () {
  "use strict";
  /* плавают виды, у которых есть изображение */
  var FISH = window.FISH.filter(function (f) { return f.art; }), stage = document.getElementById("stage"), cv = document.getElementById("water");
  var calm = matchMedia("(prefers-reduced-motion: reduce)"), D = 1400;
  var gl = null;
  /* с диска (file://) браузер не даёт загрузить рыб в WebGL: показываем картинки */
  if (location.protocol !== "file:") try { gl = cv.getContext("webgl", { alpha: false, antialias: true, powerPreference: "low-power" }); } catch (e) { gl = null; }
  if (!gl) { stage.classList.add("nogl"); window.Tank = { ok: false, focus: function () {}, feed: function () {}, layout: function () {} }; return; }

  var broken = false;
  var ALL = ["#0f6b82", "#04283f"], W = 1, H = 1, dpr = 1;
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function prog(v, f) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) {
      var o = gl.createShader(s[0]); gl.shaderSource(o, "precision highp float;" + s[1]); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    });
    gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) broken = true;
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
    return { p: p, u: u };
  }
  var CAU = "float cau(vec2 p,float t){vec2 i=p;float c=1.;for(int n=1;n<4;n++){float k=t*(1.-3.5/float(n));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.006),p.y/(cos(i.y+k)/.006)));}c/=3.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}";

  var water = prog("attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}",
    "uniform vec2 r;uniform float t,sy;uniform vec3 A,B;" + CAU +
    "float ns(float x){return sin(x)*.5+sin(x*2.3+1.7)*.3+sin(x*4.1+.6)*.2;}" +
    "void main(){vec2 q=gl_FragCoord.xy/r;float h=q.y;float asp=r.x/r.y;" +
    "vec3 c=mix(B,A,smoothstep(-.05,1.,h));" +
    "float a=(q.x-.5)*asp+(1.-h)*.35;float ray=smoothstep(.1,.95,ns(a*4.6+t*.11)*.6+ns(a*9.-t*.07)*.4);c+=A*ray*.16*smoothstep(.12,1.,h);" +
    "float f=sy+.012*sin(q.x*5.+.8)+.007*sin(q.x*13.);if(h<f){float d=(f-h)/f;vec2 p=vec2((q.x-.5)*asp*9./(.35+d),4./(.35+d));" +
    "float k=min(cau(mod(p*.9,6.2832)-250.,t*.5+23.),1.);vec3 s=mix(A,vec3(.93,.95,.93),.42+.2*d);s*=.78+.22*d+.3*k;" +
    "s+=(fract(sin(dot(floor(gl_FragCoord.xy*.6),vec2(12.99,78.2)))*43758.5)-.5)*.045;c=mix(c,s,smoothstep(0.,.22,d));}" +
    "gl_FragColor=vec4(c,1.);}");

  var body = prog("attribute vec2 a;uniform vec2 r;uniform vec3 pos;uniform vec4 m;uniform vec2 s;varying vec2 v;varying float sh;" +
    "void main(){v=a;float u=a.x;float am=m.w*(.10+.9*u*u);float w=u*4.6-m.z;" +
    "vec3 p=vec3((u-.42)*s.x,(.5-a.y)*s.y,s.x*am*sin(w)-s.x*m.w*.1*sin(-m.z));" +
    "float dz=am*4.6*cos(w);float c=cos(m.y),n=sin(m.y);p.xy=vec2(p.x*c+p.y*n,p.y*c-p.x*n);" +
    "c=cos(m.x);n=sin(m.x);p=vec3(p.x*c+p.z*n,p.y,p.z*c-p.x*n);sh=clamp(1.+dz*.42*sign(c),.72,1.25);p+=pos;" +
    "float k=1400./(1400.-p.z);gl_Position=vec4(p.xy*k*2./r,0.,1.);}",
    "uniform sampler2D x;uniform vec3 A;uniform vec3 g;uniform float t;varying vec2 v;varying float sh;" + CAU +
    "void main(){vec4 c=texture2D(x,vec2(.006)+v*.988,g.x*2.6);if(c.a<.01)discard;" +
    "float l=cau(mod(v*vec2(3.2,1.7)+g.z,6.2832)-250.,t*.55+23.);c.rgb*=sh;c.rgb+=c.a*min(l,1.)*.13*(1.-v.y)*(1.-g.x);" +
    "c.rgb=mix(c.rgb,A*c.a,g.x);gl_FragColor=c*g.y;}");

  var dot = prog("attribute vec3 a;uniform vec2 r;void main(){gl_Position=vec4(a.xy*2./r,0.,1.);gl_PointSize=a.z;}",
    "void main(){vec2 q=gl_PointCoord-.5;float d=smoothstep(.5,.36,length(q));gl_FragColor=vec4(vec3(.78,.36,.14)*(1.1-q.y),1.)*d;}");

  if (broken) { stage.classList.add("nogl"); window.Tank = { ok: false, focus: function () {}, feed: function () {}, layout: function () {} }; return; }

  var quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var N = 36, strip = [], i;
  for (i = 0; i <= N; i++) strip.push(i / N, 0, i / N, 1);
  var mesh = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  var dots = gl.createBuffer();
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enableVertexAttribArray(0);

  /* изображения: степень двойки, чтобы работали мип-уровни в WebGL 1 */
  var tex = FISH.map(function () { return { t: null, asp: .42, ready: false }; });
  function load(s) {                          // картинка нужна, только когда рыба выплыла
    var o = tex[s], im; if (o.t) return;
    o.t = gl.createTexture(); im = new Image();
    im.onload = function () {
      var c = document.createElement("canvas"); c.width = 1024; c.height = 512;
      c.getContext("2d").drawImage(im, 6, 4, 1012, 504);
      o.asp = im.naturalHeight / im.naturalWidth;
      gl.bindTexture(gl.TEXTURE_2D, o.t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      o.ready = true; still();
    };
    im.src = "img/tank/" + FISH[s].art + ".webp";
  }

  /* стая: на большом экране все виды, на телефоне часть, при каждом заходе другая */
  var shoal = [], total = innerWidth < 720 ? 11 : innerWidth < 1200 ? 18 : Math.max(FISH.length, 17);
  var order = FISH.map(function (f, n) { return n; }).sort(function () { return Math.random() - .5; });
  for (i = 0; i < total; i++) shoal.push({
    s: order[i % FISH.length], lead: i < FISH.length, x: 0, y: 0, vx: 0, vy: 0, yaw: Math.random() < .5 ? 0 : Math.PI,
    z: i < 11 ? rnd(-480, 40) : rnd(-1500, -500), ph: rnd(0, 6), wait: 0, tx: 0, ty: 0, k: rnd(.85, 1.1), fog: 0, L: 200, a: 1, tz: 0
  });
  shoal.forEach(function (f) { f.home = f.z; load(f.s); });

  var focus = -1, open = false, zone = { l: 0, r: 1, t: 0, b: 1 }, food = [], A = rgb(ALL[0]), B = rgb(ALL[1]), At = A, Bt = B, lean = 0, leanT = 0, sandH = 130, sandT = 130;

  function size(f) {
    var u = clamp(W * .19, 118, 270) * f.k * (.45 + FISH[f.s].cm / 28) * Math.min(1, Math.sqrt(.46 / tex[f.s].asp));
    if (focus === f.s && f.lead) {
      var w = zone.r - zone.l, h = zone.b - zone.t;
      u = Math.min(w * .86, h * .92 / Math.max(tex[f.s].asp, .3), 700);
    }
    return u;
  }
  function pick(f) {
    var k = (D - f.z) / D, m = f.L * .42 / k;
    var l = zone.l + m, r = zone.r - m, t = zone.t + m * .5, b = Math.min(zone.b, H - sandH * .55) - m * .45;
    if (r < l) l = r = (zone.l + zone.r) / 2;
    if (b < t) t = b = (zone.t + zone.b) / 2;
    f.tx = (rnd(l, r) - W / 2) * k; f.ty = (H / 2 - rnd(t, b)) * k; f.wait = rnd(5, 12);
  }
  function place(all) {                       // сразу на места: первый кадр и режим без движения
    shoal.forEach(function (f) {
      f.L = size(f);
      if (focus === f.s && f.lead) { f.x = cx(); f.y = cy(); f.z = 0; f.yaw = Math.PI; }
      else if (all) { f.z = !open ? f.home : f.home - 900; pick(f); f.x = f.tx; f.y = f.ty; pick(f); f.yaw = f.tx > f.x ? Math.PI : 0; }
    });
  }
  function cx() { return (zone.l + zone.r) / 2 - W / 2 + shoalLead().L * .08; }
  function cy() { return H / 2 - (zone.t + zone.b) / 2; }
  function shoalLead() { return shoal.find(function (f) { return f.lead && f.s === focus; }) || shoal[0]; }

  /* рыба не должна мешать читать: за пределами своей зоны она тает */
  function veil(f) {
    if (!open || (focus === f.s && f.lead)) return 1;
    var k = D / (D - f.z), h = f.L * k * .5, x = f.x * k + W / 2, y = H / 2 - f.y * k;
    return clamp((zone.r - x - h) / 60 + 1, 0, 1) * clamp((zone.b - y - h * .5) / 40 + 1, 0, 1) * clamp((y - h * .4 - zone.t) / 30 + 1, 0, 1);
  }
  function lost(f) {
    var k = D / (D - f.z), x = f.x * k + W / 2, y = H / 2 - f.y * k;
    return x < zone.l + 20 || x > zone.r - 10 || y < zone.t + f.L * k * .12 || y > H;
  }
  function step(dt, t) {
    var e = 1 - Math.exp(-dt * 2.6), j;
    for (j = 0; j < 3; j++) { A[j] += (At[j] - A[j]) * e; B[j] += (Bt[j] - B[j]) * e; }
    sandH += (sandT - sandH) * e;
    lean += (leanT - lean) * (1 - Math.exp(-dt * 3));
    food.forEach(function (p) { p.vy += (-34 - p.vy) * dt * 2; p.y += p.vy * dt; p.x += Math.sin(t * 2 + p.o) * 8 * dt; p.age += dt; });
    food = food.filter(function (p) { return !p.eaten && p.y > -H / 2 + sandH * .4 && p.age < 30; });
    shoal.forEach(function (f) {
      var me = focus === f.s && f.lead, sp = 34 * f.k, bait = null, best = 1e9;
      f.L += (size(f) - f.L) * (1 - Math.exp(-dt * 2.2));
      var hz = me ? 0 : !open ? f.home : f.home - 900;
      f.z += (hz - f.z) * (1 - Math.exp(-dt * 1.6));
      if (me) {
        f.tx = cx() + Math.sin(t * .5) * 10; f.ty = cy() + Math.sin(t * .8) * 7;
        sp = clamp(Math.hypot(f.tx - f.x, f.ty - f.y) * 1.7, 0, 1100);
      } else {
        if (!open && f.z > -700) food.forEach(function (p) {
          var d = Math.hypot(p.x - f.x, p.y - f.y); if (d < best && d < 620) { best = d; bait = p; }
        });
        if (bait) {
          sp = 150 * f.k; f.tx = bait.x; f.ty = bait.y; f.wait = 0;
          var hx = f.x + (f.yaw > 1.57 ? 1 : -1) * f.L * .4;
          if (Math.hypot(bait.x - hx, bait.y - f.y) < f.L * .13 + 10 || best < 16) { bait.eaten = true; pick(f); }
        } else {
          f.wait -= dt; if (f.wait < 0 || Math.hypot(f.tx - f.x, f.ty - f.y) < 40) pick(f);
        }
      }
      if (!me && !bait && (open ? veil(f) < 1 : lost(f))) sp = 420;
      if (!me) shoal.forEach(function (o) {          // не слипаться
        if (o === f || Math.abs(o.z - f.z) > 420) return;
        var ox = f.x - o.x, oy = f.y - o.y, gap = (f.L + o.L) * .3, od = Math.hypot(ox, oy * 1.8) || 1;
        if (od < gap) { var push = (1 - od / gap) * 170 * dt; f.x += ox / od * push; f.y += (oy || .5) / od * push * 1.8; }
      });
      f.a += (veil(f) - f.a) * (1 - Math.exp(-dt * 7));
      var dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy) || 1, ac = 1 - Math.exp(-dt * (me ? 4 : bait ? 3 : 1.1));
      f.vx += (dx / d * sp - f.vx) * ac; f.vy += (dy / d * sp * (me ? 1 : .55) - f.vy) * ac;
      f.x += f.vx * dt; f.y += f.vy * dt;
      var v = Math.hypot(f.vx, f.vy), face = me && d < 60 ? Math.PI + lean : f.vx > 6 ? Math.PI : f.vx < -6 ? 0 : f.yaw > 1.57 ? Math.PI : 0;
      f.yaw += (face - f.yaw) * (1 - Math.exp(-dt * 4));
      f.ph += dt * (2.6 + Math.min(v, 420) * .035);
      f.am = .045 + Math.min(v, 300) * .00016;
      f.pitch = clamp(f.vy / (Math.abs(f.vx) + 60), -.45, .45) * (me ? .3 : 1);
    });
  }

  function draw(t) {
    gl.viewport(0, 0, cv.width, cv.height);
    gl.useProgram(water.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(water.u.r, cv.width, cv.height); gl.uniform1f(water.u.t, t); gl.uniform1f(water.u.sy, sandH / H);
    gl.uniform3fv(water.u.A, A); gl.uniform3fv(water.u.B, B); gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(body.p); gl.bindBuffer(gl.ARRAY_BUFFER, mesh); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(body.u.r, W, H); gl.uniform1f(body.u.t, t);
    var mid = [0, 1, 2].map(function (j) { return A[j] * .55 + B[j] * .45; }); gl.uniform3fv(body.u.A, mid);
    shoal.slice().sort(function (a, b) { return a.z - b.z; }).forEach(function (f) {
      if (!tex[f.s].ready || f.a < .01) return;
      gl.bindTexture(gl.TEXTURE_2D, tex[f.s].t);
      gl.uniform3f(body.u.pos, f.x, f.y, f.z);
      gl.uniform4f(body.u.m, f.yaw, f.pitch || 0, f.ph, f.am || .045);
      gl.uniform2f(body.u.s, f.L, f.L * tex[f.s].asp);
      gl.uniform3f(body.u.g, clamp(-f.z / 2300, 0, .86), f.a, f.k * 9);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (N + 1) * 2);
    });
    if (food.length) {
      var q = []; food.forEach(function (p) { q.push(p.x, p.y, p.r * dpr); });
      gl.useProgram(dot.p); gl.bindBuffer(gl.ARRAY_BUFFER, dots); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.uniform2f(dot.u.r, W, H); gl.drawArrays(gl.POINTS, 0, food.length);
    }
  }

  /* свободное от текста место */
  function layout() {
    var r = stage.getBoundingClientRect(), c = document.getElementById(open ? "card" : "hello").getBoundingClientRect();
    var one = stage.clientWidth < 900, w = Math.round(r.width), h = Math.round(r.height);
    if (!w || !h) return;
    dpr = Math.min(devicePixelRatio || 1, w < 720 ? 1.75 : 1.6);
    if (h > 1100) dpr = Math.min(dpr, 1.4);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var first = W === 1; W = w; H = h; sandT = !open ? clamp(H * .17, 80, 150) : 46; if (first) sandH = sandT;
    if (one) zone = !open ? { l: 0, r: W, t: c.bottom - r.top + 6, b: H - 10 } : { l: 8, r: W - 8, t: 96, b: c.top - r.top - 26 };
    else zone = !open ? { l: c.right - r.left - 40, r: W, t: 70, b: H } : { l: 16, r: c.left - r.left - 24, t: 100, b: H - 60 };
    if (first) place(true);
    still();
  }
  new ResizeObserver(layout).observe(stage);

  var seen = true, last = 0, raf = 0, clock = 0;
  function loop(n) {
    raf = 0; var dt = Math.min((n - last) / 1000, .05); last = n; clock += dt;
    step(dt, clock); draw(clock); hint(); run();
  }
  function run() { if (!raf && seen && !document.hidden && !calm.matches) raf = requestAnimationFrame(loop); }
  function wake() { last = performance.now(); run(); }
  function still() { if (calm.matches) { A = At.slice(); B = Bt.slice(); sandH = sandT; place(focus >= 0); shoal.forEach(function (f) { f.a = veil(f); }); draw(3); } }
  new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (seen) wake(); }).observe(stage);
  document.addEventListener("visibilitychange", wake);
  calm.addEventListener && calm.addEventListener("change", function () { still(); wake(); });
  cv.addEventListener("webglcontextlost", function () { stage.classList.add("nogl"); });

  /* курсор и касание */
  var tip = document.getElementById("tip"), over = null, mouse = null;
  function hit(px, py) {
    var best = null;
    shoal.forEach(function (f) {
      if (f.a < .4) return;
      var k = D / (D - f.z), x = f.x * k + W / 2, y = H / 2 - f.y * k, w = Math.max(f.L * k * .46, 26), h = Math.max(f.L * k * tex[f.s].asp * .42, 22);
      if (Math.pow((px - x) / w, 2) + Math.pow((py - y) / h, 2) < 1 && (!best || f.z > best.z)) best = f;
    });
    return best;
  }
  function hint() {
    over = mouse ? hit(mouse[0], mouse[1]) : null;
    if (over && over.s === focus && over.lead) over = null;
    tip.hidden = !over; cv.style.cursor = over ? "pointer" : !open ? "crosshair" : "default";
    if (over) {
      var k = D / (D - over.z), name = FISH[over.s].short;
      if (tip.textContent !== name) tip.textContent = name;
      tip.style.transform = "translate(" + clamp(over.x * k + W / 2, 90, W - 90) + "px," + (H / 2 - over.y * k - over.L * k * tex[over.s].asp * .5 - 34) + "px) translateX(-50%)";
    }
  }
  function at(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  cv.addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse") return; mouse = at(e); leanT = (mouse[0] / W - .3) * .9; if (calm.matches) hint(); });
  cv.addEventListener("pointerleave", function () { mouse = null; leanT = 0; tip.hidden = true; });
  cv.addEventListener("click", function (e) {
    var p = at(e), f = hit(p[0], p[1]);
    if (f && !(f.s === focus && f.lead)) { tip.hidden = true; mouse = null; stage.dispatchEvent(new CustomEvent("fish", { detail: FISH[f.s].id })); }
    else if (!f && !open) feed(p[0], p[1]);
  });

  function feed(px, py) {
    if (calm.matches) return;
    if (px == null) { px = (zone.l + zone.r) / 2; py = zone.t + 20; }
    for (var j = 0; j < 18 && food.length < 70; j++)
      food.push({ x: px - W / 2 + rnd(-.13, .13) * Math.min(zone.r - zone.l, 1100), y: H / 2 - py + rnd(-14, 14), vy: -rnd(20, 90), r: rnd(8, 13), o: rnd(0, 6), age: 0 });
  }
  window.Tank = {
    ok: true, feed: feed, layout: layout,
    /* water приходит от карточки; у вида без изображения плавает стая */
    focus: function (id, water) {
      var was = focus; focus = FISH.findIndex(function (f) { return f.id === id; }); open = !!id;
      if (focus >= 0 && !shoal.some(function (f) { return f.lead && f.s === focus; })) {
        var g = shoal.filter(function (f) { return f.lead && f.s !== was; })[0];
        g.s = focus; g.x = -W / 2 - 260; g.y = 0; g.a = 1; load(focus);
      }
      var p = water || ALL; At = rgb(p[0]); Bt = rgb(p[1]); food = []; leanT = 0;
      layout(); shoal.forEach(function (f) { if (!(focus === f.s && f.lead)) pick(f); }); still(); wake();
    },
    state: function () { return { focus: focus, zone: zone, food: food.length, fish: shoal.map(function (f) { return [f.s, Math.round(f.x), Math.round(f.y), Math.round(f.z), Math.round(f.L)]; }) }; }
  };
  wake();
})();
