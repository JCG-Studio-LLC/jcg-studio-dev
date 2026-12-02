/* Poppy glass petals, built from scratch.
   Every petal is its own curved, ruffled surface (a mesh shaped in the vertex shader) with a
   glass material (veins, light through the ruffles, a fine bright lip). Each placement grows
   its own set of petals from a seed, so no two corners match. Petals overlap and each
   casts a soft shadow on the ones behind it. The flower turns into frame whole, its petals
   parting slightly and closing up as it settles.
   <canvas data-bloom="bl|br|tl|tr" data-seed="n" [data-scrub="view"]>                                              */
(function(){
  var VERT = [
  'attribute vec2 aUV;',                 // u -1..1 across the petal, v 0..1 base to lip
  'uniform vec2 uRes, uFlip, uBase, uTilt;',
  'uniform float uUnit, uTime, uAngle, uLen, uSpread, uSeed, uOpen, uShadow;',
  'uniform vec4 uShape;',                // roundness, lean, twist, ruffle count
  'uniform vec4 uForm;',                 // ruffle depth, cup, lift, lip wave
  'varying vec2 vUV; varying vec3 vN; varying vec2 vPos; varying float vR;',
  'vec3 surf(float u, float v){',
  '  float sp  = uSpread*mix(.28,1.,uOpen);',
  '  float len = uLen*mix(.10,1.,uOpen);',
  '  float s = uSeed*6.283;',
  '  float prof = pow(max(cos(u*1.5708),0.), uShape.x);',
  '  float wave = 1. + uForm.w*(sin(u*2.6+s+uTime*.17) + .6*sin(u*5.9+s*2.3-uTime*.13) + .14*sin(u*13.+s*4.1+uTime*.21));',
  '  float R = len*prof*(1.+uShape.y*u)*wave;',
  '  float r = v*R;',
  '  float th = u*sp + uShape.z*v*v;',
  '  float amp = uForm.x*mix(2.6,1.,uOpen);',
  '  float ruf = sin(u*uShape.w+s*1.7+uTime*.27) + .5*sin(u*uShape.w*2.3+s*3.1-uTime*.19);',
  '  float z = len*(amp*ruf*v*v + uForm.y*u*u*v + uForm.z*v*v);',
  '  return vec3(r*cos(th), r*sin(th), z);',
  '}',
  'void main(){',
  '  float u = aUV.x, v = aUV.y*(1.+.16*uShadow);',          // the shadow reaches past the lip
  '  vec3 p = surf(u,v);',
  '  vec3 du = surf(min(u+.012,1.),v)-surf(max(u-.012,-1.),v);',
  '  vec3 dv = surf(u,v+.012)-surf(u,max(v-.012,0.));',
  '  vec3 n = cross(du,dv); float l = length(n); n = l > 1e-7 ? n/l : vec3(0.,0.,1.); if(n.z < 0.) n = -n;',
  '  float c = cos(uAngle), s = sin(uAngle); mat2 rot = mat2(c, s, -s, c);',
  '  vec2 xy = uBase + rot*p.xy + p.z*uTilt;',
  '  vN = vec3(rot*n.xy, n.z); vUV = vec2(u,v); vPos = xy; vR = length(surf(u,1.).xy);',
  '  vec2 clip = xy*uUnit/uRes*2.-1.;',
  '  gl_Position = vec4(mix(clip,-clip,uFlip), 0., 1.);',
  '}'].join('\n');

  var FRAG = [
  '#ifdef GL_OES_standard_derivatives',
  '#extension GL_OES_standard_derivatives : enable',
  '#define FW(x) fwidth(x)',
  '#else',
  '#define FW(x) 0.03',
  '#endif',
  'precision highp float;',
  'varying vec2 vUV; varying vec3 vN; varying vec2 vPos; varying float vR;',
  'uniform float uTime, uSeed, uShadow, uAlpha, uVein, uTouch;',
  'uniform vec2 uLight;',
  'float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }',
  'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);',
  '  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }',
  'float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }',
  // one family of veins: crisp lines fanning from the base, each with its own place and strength
  'float veins(float x, float seed, float w){',
  '  float id = floor(x), f = fract(x);',
  '  float c = .5 + (hash(vec2(id, seed))-.5)*.7;',
  '  float aa = FW(x)*1.1;',
  '  float l = 1.-smoothstep(w, w+aa, abs(f-c));',
  '  return l*(.30+.70*hash(vec2(id*1.7+.3, seed+3.)))*clamp(1.4-aa*3.,0.,1.);',
  '}',
  // main veins, then finer ones that join in toward the lip
  'float veinField(float x, float v, float so){',
  '  float a = veins(x*13.+so, 1.+so, .020);',
  '  float b = veins(x*29.+so*2., 2.+so, .024)*smoothstep(.14,.46,v);',
  '  float c = veins(x*67.+so*3., 3.+so, .032)*smoothstep(.40,.78,v);',
  '  float d = veins(x*151.+so*5., 4.+so, .045)*smoothstep(.62,.95,v);',
  '  return max(max(a, b*.82), max(c*.62, d*.42))*smoothstep(0.,.07,v);',
  '}',
  'void main(){',
  '  float u = vUV.x, v = vUV.y;',
  '  if(uShadow > .5){',
  '    float a = .54*(1.-smoothstep(.72,1.16,v))*uAlpha;',
  '    gl_FragColor = vec4(vec3(.42,.06,0.)*a, a); return;',
  '  }',
  '  float so = uSeed*31.;',
  '  float warp = fbm(vec2(u*3.+so, v*2.3));',
  '  float uu = u + (warp-.5)*.22*v + (noise(vec2(u*9.+so, v*6.))-.5)*.030*v;',     // veins wander and bend
  '  float vf = veinField(uu, v, so)*(.42+.58*smoothstep(.24,.62,fbm(vec2(uu*7.+so, v*2.6))));',      // veins glint in passages, not as stripes
  '  float relief = veinField(uu+.003, v, so) - veinField(uu-.003, v, so);',          // one side of each vein lit, the other shaded
  '  float fibre = fbm(vec2(uu*uVein*5.+so, v*5. - uTime*.012));',                   // silk grain between the veins
  '  float silk = fbm(vec2(uu*uVein*.24+so*.7, v*1.6 - uTime*.02));',
  '  float band = smoothstep(.40,.74, fbm(vec2(uu*uVein*.06+so*.3, v*1.2 + uTime*.03)));',
  '  vec3 n = normalize(vN);',
  '  vec2 toL = uLight-vPos;',
  '  vec3 Ld = normalize(vec3(toL, .30));',
  '  float wrap = dot(n,Ld)*.5+.5;',
  '  float spec = pow(max(dot(n, normalize(Ld+vec3(0.,0.,1.))),0.), 26.);',
  '  float near = exp(-dot(toL,toL)/.22)*(.3+.7*uTouch);',
  '  float thin = smoothstep(.05,1.,v);',
  '  float lum = -.03 + .62*wrap*wrap + .26*thin + .46*spec + .34*band*(.4+.6*thin) + .18*silk + .40*near;',
  '  lum += (fibre-.5)*.07 + relief*.09;',
  '  vec3 deep = vec3(.70,.13,.008), body = vec3(.93,.33,.03), lite = vec3(1.,.61,.12), glow = vec3(1.,.87,.52);',
  '  vec3 c = mix(deep, body, smoothstep(.16,.52,lum));',
  '  c = mix(c, lite, smoothstep(.50,.82,lum));',
  '  c = mix(c, glow, smoothstep(.84,1.22,lum));',
  '  c += vf*(.08+.32*lum+.20*band+.34*spec+.40*near)*vec3(1.,.76,.36);',            // veins catch the light
  '  c *= 1.-.05*smoothstep(.55,.2,fibre);',                                  // and the glass between them deepens
  // the lip
  '  float s = (1.-v)*vR;',
  '  float glint = .6+.8*noise(vec2(u*24.+so, uTime*.25));',
  '  c += vec3(.30,.16,.02)*smoothstep(.09,0.,s)*(.5+.5*thin);',
  '  c += vec3(.22,.13,.03)*smoothstep(.004,0.,abs(s-.016));',                        // a second faint line: the thickness of the glass
  '  c *= 1.-.30*smoothstep(.016,.008,s)*smoothstep(.0035,.007,s);',
  '  c = mix(c, vec3(1.,.80,.36)*glint + .3*near, smoothstep(.0055,.0025,s));',
  '  c += vec3(.34,.19,.03)*pow(1.-abs(n.z),3.)*.7;',                                 // curled glass catches the light
  '  float al = uAlpha*(.90+.10*smoothstep(.0,.03,s));',
  '  gl_FragColor = vec4(c*al, al);',
  '}'].join('\n');

  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var D = Math.PI/180;

  function rng(seed){ var s = (seed*7919+104729) % 233280; return function(){ s = (s*9301+49297) % 233280; return s/233280; }; }

  // one placement's petals, back to front
  function grow(seed){
    var r = rng(seed), N = 5 + Math.floor(r()*2), list = [], k, t;
    for(k = 0; k < N; k++){
      t = k/(N-1);
      list.push({
        angle:(96 - t*90 + (r()-.5)*12)*D, len:.62 + .40*t + (r()-.5)*.18, spread:(37 + r()*17)*D,
        base:[-.06 + r()*.05, -.06 + r()*.05], seed:r(),
        shape:[.22 + r()*.16, (r()-.5)*.40, (r()-.5)*.70, 6 + r()*6],
        form:[.070 + r()*.060, r()*.08, (r()-.5)*.06, .050 + r()*.045]
      });
    }
    for(k = 0; k < 2; k++){                                     // two small petals in front, for depth
      list.push({
        angle:(18 + r()*60)*D, len:.34 + r()*.18, spread:(34 + r()*14)*D,
        base:[-.05 + r()*.04, -.05 + r()*.04], seed:r(),
        shape:[.24 + r()*.16, (r()-.5)*.36, (r()-.5)*.6, 6 + r()*5],
        form:[.070 + r()*.05, r()*.08, (r()-.5)*.06, .05 + r()*.04]
      });
    }
    return list;
  }

  function mount(canvas){
    var gl = canvas.getContext('webgl', {premultipliedAlpha:true, antialias:true, alpha:true});
    if(!gl){ canvas.style.display = 'none'; return; }
    gl.getExtension('OES_standard_derivatives');             // lets the veins stay crisp at any size
    function sh(type, src){ var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);

    // one shared grid, denser toward the side edges
    var NU = 72, NV = 30, verts = [], idx = [], i, j;
    for(j = 0; j <= NV; j++) for(i = 0; i <= NU; i++){ verts.push(Math.sin((i/NU*2-1)*Math.PI/2), j/NV); }
    for(j = 0; j < NV; j++) for(i = 0; i < NU; i++){ var a = j*(NU+1)+i, b = a+1, c = a+NU+1, d = c+1; idx.push(a,b,c, b,d,c); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'aUV'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['uRes','uFlip','uBase','uTilt','uUnit','uTime','uAngle','uLen','uSpread','uSeed','uOpen','uShadow','uShape','uForm','uAlpha','uVein','uTouch','uLight']
      .forEach(function(n){ U[n] = gl.getUniformLocation(prog, n); });
    gl.enable(gl.BLEND);

    var corner = canvas.getAttribute('data-bloom') || 'bl';
    var fx = corner.charAt(1) === 'r' ? 1 : 0, fy = corner.charAt(0) === 't' ? 1 : 0;
    var seed = parseFloat(canvas.getAttribute('data-seed') || '0');
    var petals = grow(seed + 1);
    gl.uniform2f(U.uFlip, fx, fy);

    var dpr = 1, unit = 1, W = 0, H = 0;
    function resize(){
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.round(canvas.clientWidth*dpr); H = Math.round(canvas.clientHeight*dpr);
      if(canvas.width !== W || canvas.height !== H){ canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H);
      var full = canvas.clientWidth >= canvas.parentNode.clientWidth - 1;
      unit = Math.min(H*.78, W*(full ? (W < H*1.2 ? .88 : .52) : .58));
      gl.uniform2f(U.uRes, W, H); gl.uniform1f(U.uUnit, unit);
    }
    window.addEventListener('resize', resize); resize();

    var light = [.9,.8], target = [.9,.8], touch = 0, touchTarget = 0, lastMove = -1e9;
    var opened = false, visible = false, running = false;
    function point(e){
      if(!visible) return;
      var r = canvas.getBoundingClientRect();
      var x = (e.clientX-r.left)*dpr, y = (r.bottom-e.clientY)*dpr;
      target[0] = (fx ? W-x : x)/unit; target[1] = (fy ? H-y : y)/unit;
      touchTarget = 1; lastMove = performance.now(); kick();
    }
    window.addEventListener('pointermove', point, {passive:true});
    window.addEventListener('pointerdown', point, {passive:true});

    // The whole flower turns about its corner. Every petal rides its own soft spring toward a target turn
    // (-1 = turned away below the frame, 0 = in place, +1 = turned away past it); longer petals are a touch
    // slower, so the petals part on the way and close up as it settles. Petals never change shape.
    // The target is: canvas.__turn if the page sets it; with data-scrub="view", the section's place in the
    // viewport (turns in as it arrives, on and out as it leaves); otherwise 0 once the canvas scrolls into view.
    var TURN = 140*D, PIVOT = [-.03,-.03];
    var scrub = canvas.getAttribute('data-scrub');
    var state = petals.map(function(){ return {x:-1, v:0}; });
    function ease(x){ return x*x*(3-2*x); }
    function goal(){
      if(typeof canvas.__turn === 'number') return canvas.__turn;
      if(scrub === 'view'){
        var r = canvas.parentNode.getBoundingClientRect(), vh = window.innerHeight;
        var arrive = Math.min(Math.max((vh - r.top)/(vh*.65), 0), 1), leave = Math.min(Math.max((vh*.35 - r.bottom)/(vh*.35), 0), 1);
        return -(1-ease(arrive)) + ease(leave);
      }
      return opened ? 0 : -1;
    }
    function step(dt){
      var g = goal(), z = .74;
      for(var k = 0; k < petals.length; k++){
        var s = state[k], w = 2.9 - .45*petals[k].len - .02*k;
        if(still){ s.x = g; s.v = 0; continue; }
        s.v += (w*w*(g - s.x) - 2*z*w*s.v)*dt; s.x += s.v*dt;
      }
    }

    function draw(t){
      gl.uniform1f(U.uTime, (still ? 30 : t) + seed*37);
      gl.uniform2f(U.uLight, light[0], light[1]); gl.uniform1f(U.uTouch, touch);
      gl.uniform2f(U.uTilt, .20 + (light[0]-.7)*.06, .30 + (light[1]-.6)*.06);
      gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
      for(var k = 0; k < petals.length; k++){
        var p = petals[k], x = state[k].x;
        var alpha = Math.min(Math.max((1 - Math.abs(x))*7, 0), 1);
        if(alpha <= 0) continue;
        var rot = x*TURN + .006*Math.sin(t*.4 + p.seed*6.3);    // at rest the petals keep breathing a little
        var cr = Math.cos(rot), sr = Math.sin(rot), bx = p.base[0]-PIVOT[0], by = p.base[1]-PIVOT[1];
        gl.uniform2f(U.uBase, PIVOT[0] + cr*bx - sr*by, PIVOT[1] + sr*bx + cr*by);
        gl.uniform1f(U.uAngle, p.angle + rot);
        gl.uniform1f(U.uLen, p.len); gl.uniform1f(U.uSpread, p.spread); gl.uniform1f(U.uSeed, p.seed); gl.uniform1f(U.uOpen, 1);
        gl.uniform4f(U.uShape, p.shape[0], p.shape[1], p.shape[2], p.shape[3]);
        gl.uniform4f(U.uForm, p.form[0], p.form[1], p.form[2], p.form[3]);
        gl.uniform1f(U.uVein, 46*p.spread/(38*D));
        gl.uniform1f(U.uAlpha, alpha);
        // shadow on whatever is already there, never on the bare ground
        gl.uniform1f(U.uShadow, 1); gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
        gl.uniform1f(U.uShadow, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      }
    }
    // for checking single frames: draw the flower at a given turn (default: at rest)
    canvas.__draw = function(turn){ state.forEach(function(s){ s.x = turn || 0; s.v = 0; }); draw(20); };
    canvas.__nudge = function(v){ state.forEach(function(s, k){ s.v += v*(1 - .08*k); }); if(visible) kick(); };   // a flick the springs settle from
    canvas.__peek = function(){ return {opened:opened, visible:visible, running:running, goal:goal(), turn:state.map(function(s){ return +s.x.toFixed(3); })}; };

    var t0 = performance.now(), last = 0;
    function frame(now){
      running = false;
      if(!visible || document.hidden) return;
      var t = (now-t0)/1000, dt = Math.min((now-(last || now))/1000, 1/20); last = now;
      if(now-lastMove > 2600){ touchTarget = 0; target[0] = .85+.35*Math.sin(t*.21+seed); target[1] = .75+.25*Math.sin(t*.33+1.3+seed); }
      light[0] += (target[0]-light[0])*.07; light[1] += (target[1]-light[1])*.07; touch += (touchTarget-touch)*.05;
      step(dt*.5); step(dt*.5);
      draw(t);
      if(still && touch < .01 && !touchTarget && !scrub && typeof canvas.__turn !== 'number') return;   // reduced motion: hold still until touched
      kick();
    }
    function kick(){ if(!running){ running = true; requestAnimationFrame(frame); } }

    new IntersectionObserver(function(es){
      visible = es[0].isIntersecting;
      if(visible && !opened && es[0].intersectionRatio >= .25) opened = true;
      if(visible){ last = 0; kick(); }                      // no time passes while it is off screen
    }, {threshold:[0,.25,.5]}).observe(canvas);
    document.addEventListener('visibilitychange', function(){ if(!document.hidden){ last = 0; kick(); } });
  }

  Array.prototype.forEach.call(document.querySelectorAll('canvas[data-bloom]'), mount);
})();
