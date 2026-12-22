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
    gl.bindAttribLocation(p, 0, "a"); gl.bindAttribLocation(p, 1, "n"); gl.linkProgram(p);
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

  /* рыба объёмная: a = место на снимке, толщина тела и удалённость плавника от тела; n = куда смотрит поверхность.
     Правый и левый бок рисуются по очереди, side = +1 или -1 */
  var body = prog("attribute vec4 a;attribute vec3 n;uniform vec2 r;uniform vec3 pos;uniform vec4 m;uniform vec2 s;uniform float side;varying vec2 v;varying vec3 nn;varying float th;" +
    "void main(){v=a.xy;th=a.z;float u=a.x,am=m.w*(.10+.9*u*u),w=u*4.6-m.z,fl=u*11.-m.z*1.25+a.y*2.;" +
    "float k=am*4.6*cos(w)+a.w*.20*cos(fl),t=a.z*side;" +
    "vec3 p=s.x*vec3(u-.42-t*k,(.5-a.y)*s.y/s.x,am*sin(w)+m.w*.1*sin(m.z)+t+a.w*.018*sin(fl));" +
    "vec3 q=vec3(n.x-k*n.z*side,n.y,n.z*side+k*n.x);" +
    "float c=cos(m.y),e=sin(m.y);p.xy=vec2(p.x*c+p.y*e,p.y*c-p.x*e);q.xy=vec2(q.x*c+q.y*e,q.y*c-q.x*e);" +
    "c=cos(m.x);e=sin(m.x);p=vec3(p.x*c+p.z*e,p.y,p.z*c-p.x*e)+pos;nn=vec3(q.x*c+q.z*e,q.y,q.z*c-q.x*e);" +
    "float d=1400./(1400.-p.z);gl_Position=vec4(p.xy*d*2./r,0.,1.);}",
    "uniform sampler2D x;uniform vec3 A;uniform vec3 g;uniform float t;varying vec2 v;varying vec3 nn;varying float th;" + CAU +
    "void main(){vec4 c=texture2D(x,vec2(.006)+v*.988,g.x*2.6);if(c.a<.01)discard;" +
    "vec3 n=normalize(nn);float b=smoothstep(0.,.03,th),d=dot(n,vec3(-.22,.80,.56))-.56;" +
    "float lit=dot(c.rgb,vec3(.3,.59,.11));c.rgb*=1.+d*(d>0.?.62*(1.-lit*.9):.34+.3*lit);" +                                               // свет сверху, бок в профиль остаётся как на снимке
    "float l=cau(mod(v*vec2(3.2,1.7)+g.z,6.2832)-250.,t*.55+23.);c.rgb+=c.a*min(l,1.)*.17*mix(1.-v.y,clamp(.3+n.y,0.,1.),b)*(1.-g.x)*(1.-lit*.6);" +
    "c.rgb+=c.a*b*vec3(.80,.94,1.)*pow(max(dot(n,vec3(-.125,.453,.883)),0.),34.)*.13;" +   // влажный блик
    "c.rgb=mix(c.rgb,A*c.a,max(g.x,b*.38*pow(1.-clamp(n.z,0.,1.),3.)));gl_FragColor=vec4(min(c.rgb,vec3(c.a)),c.a)*g.y;}");

  var dot = prog("attribute vec3 a;uniform vec2 r;void main(){gl_Position=vec4(a.xy*2./r,0.,1.);gl_PointSize=a.z;}",
    "void main(){vec2 q=gl_PointCoord-.5;float d=smoothstep(.5,.36,length(q));gl_FragColor=vec4(vec3(.78,.36,.14)*(1.1-q.y),1.)*d;}");

  if (broken) { stage.classList.add("nogl"); window.Tank = { ok: false, focus: function () {}, feed: function () {}, layout: function () {} }; return; }

  var quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  /* контур тела без плавников по снимку: спина и брюхо в долях высоты картинки, в точках US по длине */
  var US = [0, .04, .1, .18, .28, .4, .52, .64, .74, .82], SHAPE = {
    "acei-luwala": [[.57,.447,.281,.167,.1,.1,.14,.24,.33,.4], [.64,.746,.851,.904,.955,.94,.87,.81,.74,.71]],
    "aurika": [[.532,.439,.255,.153,.153,.167,.252,.361,.401,.41], [.583,.616,.653,.713,.773,.753,.732,.652,.621,.601]],
    "baenschi": [[.517,.448,.326,.186,.12,.18,.245,.32,.38,.4], [.564,.599,.674,.791,.885,.91,.86,.77,.66,.62]],
    "fryeri": [[.548,.452,.363,.274,.2,.21,.27,.37,.45,.47], [.61,.699,.774,.842,.91,.94,.9,.86,.78,.72]],
    "gallireya": [[.388,.332,.237,.164,.14,.16,.2,.27,.32,.33], [.448,.5,.547,.616,.67,.64,.62,.57,.52,.51]],
    "hajomaylandi": [[.625,.397,.243,.11,.06,.1,.17,.29,.39,.39], [.676,.794,.868,.934,.98,.94,.9,.82,.72,.72]],
    "johannii": [[.4,.335,.243,.191,.13,.12,.15,.21,.27,.31], [.483,.53,.574,.622,.68,.67,.62,.58,.52,.52]],
    "lion": [[.425,.339,.23,.144,.153,.161,.217,.313,.391,.423], [.505,.593,.658,.735,.82,.85,.792,.711,.648,.632]],
    "lithobates": [[.286,.277,.204,.141,.12,.15,.24,.36,.5,.55], [.354,.388,.456,.544,.65,.67,.71,.73,.71,.72]],
    "magunga": [[.46,.335,.258,.172,.155,.183,.237,.312,.366,.383], [.54,.57,.645,.72,.79,.815,.785,.74,.65,.62]],
    "mbamba": [[.502,.44,.339,.246,.181,.192,.238,.331,.408,.431], [.545,.603,.671,.71,.77,.78,.749,.671,.592,.571]],
    "mdoka": [[.562,.53,.349,.231,.13,.125,.18,.3,.41,.43], [.687,.698,.772,.84,.89,.9,.86,.77,.67,.64]],
    "membe": [[.424,.389,.279,.187,.132,.131,.158,.246,.317,.355], [.527,.532,.556,.578,.604,.645,.65,.625,.57,.542]],
    "ndonga": [[.329,.289,.235,.161,.13,.17,.2,.25,.37,.41], [.379,.426,.477,.53,.61,.64,.63,.61,.57,.55]],
    "neon-spot": [[.393,.312,.196,.121,.11,.11,.144,.22,.321,.363], [.485,.549,.601,.636,.701,.718,.676,.634,.566,.549]],
    "nkhata": [[.437,.373,.247,.152,.13,.145,.2,.31,.42,.45], [.538,.614,.69,.753,.8,.79,.77,.73,.7,.71]],
    "otter": [[.566,.507,.401,.282,.225,.25,.31,.419,.489,.5], [.634,.672,.74,.79,.829,.819,.779,.719,.669,.659]],
    "perileucos": [[.37,.285,.19,.135,.125,.135,.18,.25,.32,.34], [.41,.48,.53,.58,.63,.62,.58,.53,.49,.5]],
    "phenochilus": [[.609,.517,.298,.113,.07,.06,.1,.24,.38,.4], [.788,.801,.828,.894,.93,.95,.91,.83,.7,.66]],
    "polit": [[.455,.367,.267,.204,.204,.222,.278,.356,.455,.478], [.64,.7,.745,.805,.815,.8,.785,.74,.715,.69]],
    "red-dragon": [[.402,.316,.194,.089,.037,.044,.088,.177,.266,.272], [.507,.557,.608,.673,.727,.713,.661,.572,.511,.507]],
    "red-flash": [[.369,.317,.206,.099,.084,.106,.179,.332,.506,.527], [.427,.5,.607,.685,.728,.796,.785,.724,.735,.755]],
    "red-red": [[.403,.296,.194,.113,.17,.175,.225,.31,.385,.38], [.5,.565,.624,.661,.7,.71,.67,.64,.61,.61]],
    "red-rubin": [[.469,.447,.368,.241,.155,.165,.215,.33,.4,.41], [.509,.553,.645,.689,.73,.76,.72,.66,.61,.61]],
    "snow-prince": [[.444,.35,.188,.085,.06,.07,.13,.27,.38,.38], [.607,.684,.786,.872,.94,.96,.9,.82,.76,.76]],
    "spilonotus": [[.517,.414,.29,.145,.07,.09,.16,.3,.4,.42], [.6,.669,.766,.828,.92,.95,.89,.82,.76,.74]],
    "trewavasae": [[.463,.396,.258,.216,.162,.177,.197,.252,.34,.362], [.553,.613,.692,.729,.751,.722,.654,.585,.555,.565]],
    "yellow": [[.466,.44,.34,.254,.2,.165,.19,.27,.385,.48], [.51,.66,.7,.735,.785,.8,.775,.755,.695,.71]],
    "maingano": [[.411,.319,.205,.135,.13,.15,.165,.21,.31,.365], [.546,.62,.656,.715,.765,.745,.735,.72,.655,.62]],
    "crabro": [[.41,.346,.235,.18,.135,.125,.15,.2,.32,.385], [.475,.53,.59,.645,.695,.685,.655,.6,.548,.56]],
    "socolofi": [[.409,.326,.227,.155,.13,.15,.19,.255,.325,.34], [.475,.541,.608,.715,.785,.765,.75,.71,.635,.565]],
    "kimpuma": [[.467,.365,.19,.073,.03,.06,.15,.27,.39,.47], [.599,.672,.737,.825,.891,.905,.915,.86,.765,.775]],
    "chilumba": [[.44,.372,.235,.15,.115,.13,.15,.225,.335,.365], [.545,.57,.63,.687,.73,.735,.695,.63,.56,.57]]
  };
  function along(a, u) {
    if (u >= .82) return a[9];
    for (var k = 1; US[k] < u; k++);
    return a[k - 1] + (a[k] - a[k - 1]) * clamp((u - US[k - 1]) / (US[k] - US[k - 1]), 0, 1);
  }
  function smooth(a, u) { var x = 0, k; for (k = -3; k <= 3; k++) x += along(a, clamp(u + k * .016, 0, 1)); return x / 7; }
  var NU = 44, NB = 12, ROW = NB + 5, idx = [], i, j;
  for (i = 0; i < NU; i++) for (j = 0; j < ROW - 1; j++) { var q0 = i * ROW + j; idx.push(q0, q0 + 1, q0 + ROW, q0 + ROW, q0 + 1, q0 + ROW + 1); }
  var faces = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  /* сечение тела овальное, к хвосту сходит на нет; плавники остаются тонкими */
  function mould(id, asp) {
    var sh = SHAPE[id] || [[.4, .3, .22, .16, .14, .15, .2, .28, .35, .38], [.5, .58, .66, .74, .8, .8, .76, .7, .65, .62]], out = [];
    function at(u, th) {
      u = clamp(u, 0, 1);
      var a = smooth(sh[0], u), b = smooth(sh[1], u), h = (b - a) / 2, e = clamp((u - .55) / .4, 0, 1);
      return [u, (a + b) / 2 - h * Math.cos(th), h * asp * (.56 - .14 * clamp(u * 3, 0, 1)) * (1 - e * e * (3 - 2 * e)) * Math.sin(th)];
    }
    for (var c = 0; c <= NU; c++) {
      var u = c / NU, up = at(u, 0)[1], lo = at(u, Math.PI)[1];
      [0, up / 2].forEach(function (v) { out.push(u, v, 0, (up - v) * asp * 3.2, 0, 0, 1); });
      for (var k = 0; k <= NB; k++) {
        var th = Math.PI * k / NB, p = at(u, th), du = at(u + .02, th), d0 = at(u - .02, th), dv = at(u, th + .03), v0 = at(u, th - .03);
        var ax = du[0] - d0[0], ay = -(du[1] - d0[1]) * asp, az = du[2] - d0[2], by = -(dv[1] - v0[1]) * asp, bz = dv[2] - v0[2];
        var x = by * az - bz * ay, y = bz * ax, z = -by * ax, l = Math.hypot(x, y, z) || 1, m = clamp(Math.sin(th) / .5, 0, 1); m = m * m * (3 - 2 * m);
        out.push(u, p[1], Math.max(p[2], 0), 0, x / l * m, y / l * m, z / l * m + 1 - m);
      }
      [(1 + lo) / 2, 1].forEach(function (v) { out.push(u, v, 0, (v - lo) * asp * 3.2, 0, 0, 1); });
    }
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    return buf;
  }
  var dots = gl.createBuffer();
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enableVertexAttribArray(0);

  /* изображения: степень двойки, чтобы работали мип-уровни в WebGL 1 */
  var tex = FISH.map(function () { return { t: null, asp: .42, ready: false }; });
  function load(s) {                          // картинка нужна, только когда рыба выплыла
    var o = tex[s], im; if (o.t) return;
    o.t = gl.createTexture(); im = new Image();
    im.onload = function () {
      var c = document.createElement("canvas"); o.asp = im.naturalHeight / im.naturalWidth; c.width = 1024; c.height = o.asp > .5 ? 1024 : 512;
      c.getContext("2d").drawImage(im, 6, c.height / 128, 1012, c.height * 63 / 64);
      o.mesh = mould(FISH[s].art, o.asp);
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
      var v = Math.hypot(f.vx, f.vy), face = me && d < 60 ? Math.PI + lean + Math.sin(t * .45) * .42 : (f.vx > 6 ? Math.PI : f.vx < -6 ? 0 : f.yaw > 1.57 ? Math.PI : 0) + Math.sin(t * .23 + f.k * 60) * .4;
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

    gl.useProgram(body.p); gl.enableVertexAttribArray(1); gl.enable(gl.CULL_FACE); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
    gl.uniform2f(body.u.r, W, H); gl.uniform1f(body.u.t, t);
    var mid = [0, 1, 2].map(function (j) { return A[j] * .55 + B[j] * .45; }); gl.uniform3fv(body.u.A, mid);
    shoal.slice().sort(function (a, b) { return a.z - b.z; }).forEach(function (f) {
      if (!tex[f.s].ready || f.a < .01) return;
      gl.bindTexture(gl.TEXTURE_2D, tex[f.s].t);
      gl.uniform3f(body.u.pos, f.x, f.y, f.z);
      gl.uniform4f(body.u.m, f.yaw, f.pitch || 0, f.ph, f.am || .045);
      gl.uniform2f(body.u.s, f.L, f.L * tex[f.s].asp);
      gl.uniform3f(body.u.g, clamp(-f.z / 2300, 0, .86), f.a, f.k * 9);
      gl.bindBuffer(gl.ARRAY_BUFFER, tex[f.s].mesh);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
      var near = Math.cos(f.yaw) < 0 ? -1 : 1;
      [-near, near].forEach(function (sd) {        // сначала дальний бок, потом ближний
        gl.frontFace(sd > 0 ? gl.CCW : gl.CW); gl.uniform1f(body.u.side, sd); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      });
    });
    gl.disable(gl.CULL_FACE); gl.disableVertexAttribArray(1);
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
