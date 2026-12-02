/* Poppy product page: everything that moves besides the petals (those are ../petals/bloom.js).
   - reveals: [data-in] gets .in once it scrolls into view
   - tone: the top bar takes its colour from the section it sits over; the notes slide up over the first screen like a curtain
   - the notes scene: the scroll turns the petal sweeps in, brings the bottle up, walks top / heart / base, and sends light across the glass
   - how it arrives: its stage stays put as well; the scroll carries the three pictures across one at a time, pausing on each
   - the bag: size and price, add to bag, the bag panel, and the buy bar that follows down the page
   - the light on paper: its stage stays put too; the scroll pulls the picture back, sends a wave of light down the cast and stirs it
   - light on the bottle (canvas[data-glass]) and on the paper (canvas[data-light]): the kit's images, lit live in WebGL */
(function(){
  if('scrollRestoration' in history) history.scrollRestoration = 'manual';     // a reload starts at the top, so the page opens the way it was designed to
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function clamp(x, a, b){ return Math.min(Math.max(x, a === undefined ? 0 : a), b === undefined ? 1 : b); }
  function ease(x){ return x*x*(3-2*x); }
  function all(sel, root){ return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // ---------- reveals
  var seen = new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); seen.unobserve(e.target); } }); }, {threshold:.22, rootMargin:'0px 0px -6% 0px'});
  all('[data-in]').forEach(function(el){ seen.observe(el); });

  // ---------- scroll: tone, the notes scene, the buy bar, drift
  var tones = all('[data-tone]').filter(function(el){ return el !== document.body; });
  var scene = document.getElementById('notes'), pa = scene.querySelector('.pa'), pb = scene.querySelector('.pb');
  var bottle = scene.querySelector('.bottle'), head = scene.querySelector('.head'), steps = all('.step', scene), ticks = all('.ticks i', scene);
  var drifts = all('[data-drift]'), buybar = document.querySelector('.buybar'), foot = document.querySelector('footer');
  var hero = document.getElementById('top'), sceneP = 0, ticking = false;
  var glow = document.querySelector('.glow'), glowCopy = glow.querySelector('.copy'), glowP = 0;
  var arrive = document.querySelector('.arrive'), track = arrive.querySelector('.row'), shots = all('.shot', arrive), says = all('.say', arrive), marks = all('.ticks i', arrive);
  function update(){
    ticking = false;
    var vh = window.innerHeight, mid = vh*.5, i, r;
    // the top bar takes its colour from the section it is sitting over (the last one whose top has passed under it)
    var under = tones[0];
    for(i = 0; i < tones.length; i++){ if(tones[i].getBoundingClientRect().top <= 32) under = tones[i]; }
    document.body.setAttribute('data-tone', under.getAttribute('data-tone'));
    // the scene starts as soon as its stage rises into view and runs until the stage lets go
    r = scene.getBoundingClientRect();
    // the curtain: how far the notes have slid up over the first screen
    document.documentElement.style.setProperty('--cover', still ? 0 : clamp(1 - r.top/vh).toFixed(3));
    hero.style.setProperty('--hero-top', Math.min(0, vh - hero.offsetHeight) + 'px');
    var p = still ? .6 : clamp((vh*.85 - r.top)/(r.height - vh*.15));
    sceneP = p;
    var at = p < .26 ? 0 : p < .50 ? 1 : p < .74 ? 2 : 3;               // which note is up: none, top, heart, base
    var sway = [0, .06, -.05, .04][at];                                 // the petals shift a little at each note
    pa.__turn = -1 + ease(clamp(p/.2)) + sway + ease(clamp((p-.94)/.06));
    pb.__turn = -1 + ease(clamp((p-.05)/.2)) - sway + ease(clamp((p-.95)/.05));
    var b = ease(clamp((p-.03)/.3));
    bottle.style.opacity = clamp((p-.03)/.12);
    bottle.style.transform = 'translate(-50%,-50%) translateY(' + ((1-b)*9).toFixed(2) + 'vh) scale(' + (.8+.2*b).toFixed(4) + ') rotate(' + ((p-.5)*5).toFixed(2) + 'deg)';
    head.classList.toggle('in', p >= parseFloat(head.getAttribute('data-from')));
    for(i = 0; i < steps.length; i++) steps[i].classList.toggle('on', p >= parseFloat(steps[i].getAttribute('data-from')) && p < parseFloat(steps[i].getAttribute('data-to')));
    for(i = 0; i < ticks.length; i++) ticks[i].classList.toggle('on', i < at);
    // the light on paper: 0 when its stage arrives, 1 when the stage lets go; the line comes up once the light has had a moment alone
    r = glow.getBoundingClientRect();
    glowP = still ? .7 : clamp(-r.top/Math.max(1, r.height - vh));
    glowCopy.classList.toggle('in', still ? r.top < vh*.7 : glowP > .14);
    // how it arrives: the scroll carries the pictures across; f is which one is centred (it holds on each and eases between them)
    r = arrive.getBoundingClientRect();
    var a = still ? 0 : clamp(-r.top/Math.max(1, r.height - vh)), f = ease(clamp((a-.12)/.26)) + ease(clamp((a-.56)/.26));
    if(!still){
      track.style.transform = 'translate3d(' + (-f*(shots[1].offsetLeft - shots[0].offsetLeft)).toFixed(1) + 'px,0,0)';
      for(i = 0; i < shots.length; i++){
        var off = Math.min(1, Math.abs(i-f));                             // the picture in the middle is whole and bright, its neighbours stand back
        shots[i].style.opacity = (1-.5*off).toFixed(3); shots[i].style.transform = 'scale(' + (1-.06*off).toFixed(4) + ')';
      }
    }
    says[0].classList.toggle('on', still || (r.top < vh*.7 && f < 1.5)); says[1].classList.toggle('on', still || f >= 1.5);   // the blotter brings its own line
    for(i = 0; i < marks.length; i++) marks[i].classList.toggle('on', i <= Math.round(f));
    // the buy bar follows once the notes have covered the first screen and its button, until the footer arrives
    var shown = scene.getBoundingClientRect().top < vh*.08 && foot.getBoundingClientRect().top > vh*.94;
    buybar.classList.toggle('show', shown); buybar.setAttribute('aria-hidden', shown ? 'false' : 'true');
    for(i = 0; i < drifts.length; i++){
      r = drifts[i].parentNode.getBoundingClientRect();
      drifts[i].style.transform = still ? '' : 'translateY(' + (clamp((r.top + r.height/2 - mid)/vh, -1, 1)*parseFloat(drifts[i].getAttribute('data-drift'))*100).toFixed(2) + '%)';
    }
  }
  function onScroll(){ if(!ticking){ ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, {passive:true}); window.addEventListener('resize', onScroll); update();

  // ---------- the bag
  var size = '50 ml', cost = 165, held = {}, prices = {};
  var bag = document.getElementById('bag'), opener = document.querySelector('.bag-open');
  function render(){
    var count = 0, total = 0, lines = [], k;
    for(k in held){ if(held[k] > 0){ count += held[k]; total += held[k]*prices[k]; lines.push(k + ' × ' + held[k]); } }
    all('[data-count]').forEach(function(el){ el.textContent = count; });
    all('[data-total]').forEach(function(el){ el.textContent = '$' + total; });
    bag.querySelector('[data-lines]').textContent = lines.join(', ');
    bag.querySelector('[data-empty]').hidden = count > 0; bag.querySelector('[data-item]').hidden = count === 0; bag.querySelector('[data-sum]').hidden = count === 0;
    if(count === 0) bag.querySelector('[data-note]').classList.remove('on');
  }
  all('.sizes button').forEach(function(btn){
    prices[btn.getAttribute('data-size')] = parseFloat(btn.getAttribute('data-cost'));
    btn.addEventListener('click', function(){
      all('.sizes button').forEach(function(o){ o.setAttribute('aria-pressed', o === btn ? 'true' : 'false'); });
      size = btn.getAttribute('data-size'); cost = prices[size];
      all('[data-price]').forEach(function(el){ el.textContent = '$' + cost; });
      all('[data-size-out]').forEach(function(el){ el.textContent = size; });
    });
  });
  all('[data-add]').forEach(function(btn){
    var label = btn.textContent, timer;
    btn.addEventListener('click', function(){
      held[size] = (held[size] || 0) + 1; render();
      btn.textContent = 'Added to bag'; btn.classList.add('done'); clearTimeout(timer);
      timer = setTimeout(function(){ btn.textContent = label; btn.classList.remove('done'); }, 1700);
      opener.classList.add('bump'); setTimeout(function(){ opener.classList.remove('bump'); }, 450);
      all('canvas[data-bloom]').forEach(function(c){ if(c.__nudge) c.__nudge(1.5); });        // the petals answer
    });
  });
  function openBag(on){ bag.classList.toggle('open', on); bag.setAttribute('aria-hidden', on ? 'false' : 'true'); }
  opener.addEventListener('click', function(e){ e.stopPropagation(); openBag(!bag.classList.contains('open')); });
  bag.querySelector('.bag-close').addEventListener('click', function(){ openBag(false); });
  bag.querySelector('[data-remove]').addEventListener('click', function(){ held = {}; render(); });
  bag.querySelector('[data-checkout]').addEventListener('click', function(){ bag.querySelector('[data-note]').classList.add('on'); });
  document.addEventListener('click', function(e){ if(bag.classList.contains('open') && !bag.contains(e.target) && !e.target.hasAttribute('data-add')) openBag(false); });
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape') openBag(false); });
  render();

  // ---------- an image lit live: one helper, two looks
  var NOISE = [
    'float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }',
    'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);',
    '  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }'].join('\n');
  var HEAD = 'precision highp float;\nuniform sampler2D uTex; uniform vec2 uRes, uLight; uniform float uTime, uP, uTouch, uImg, uG;\n' + NOISE + '\n';
  var CAUST = [
    'float caust(vec2 q, float t){',                                                    // the classic rippling-light pattern, kept between 0 and 1
    '  vec2 p = mod(q*6.2831853, 6.2831853)-250.; vec2 i = p; float c = 1., inten = .005;',
    '  for(int n=0;n<5;n++){ float tt = t*(1.-(3.5/float(n+1)));',
    '    i = p + vec2(cos(tt-i.x)+sin(tt+i.y), sin(tt-i.y)+cos(tt+i.x));',
    '    c += 1./length(vec2(p.x/(sin(i.x+tt)/inten), p.y/(cos(i.y+tt)/inten))); }',
    '  c /= 5.; c = 1.17-pow(c,1.4); return clamp(pow(abs(c),8.), 0., 1.);',
    '}'].join('\n') + '\n';

  var GLASS = HEAD + [
    'void main(){',
    '  vec2 uv = gl_FragCoord.xy/uRes;',
    '  vec2 w = vec2(noise(uv*6.+uTime*.15), noise(uv*6.+7.-uTime*.12))-.5;',            // glass and liquid bend the picture a little
    '  vec4 a = texture2D(uTex, uv + w*.004);',
    '  vec3 c = a.rgb; float al = a.a;',
    '  if(al < .003){ gl_FragColor = vec4(0.); return; }',
    '  float lum = dot(c, vec3(.3,.6,.1))/max(al,1e-3);',
    '  float d = uv.x*.9 + uv.y*.45;',                                                    // a band of light crosses with the scroll, and drifts
    '  float band = exp(-pow((fract(d*.55 - uP*2.2 - uTime*.05)-.5)*5.5, 2.));',
    '  c += c*band*.55 + al*band*lum*lum*vec3(.5,.36,.14);',
    '  vec2 tl = uv-uLight; float L = exp(-dot(tl,tl)/.05)*(.2+.8*uTouch);',              // the light under a finger or the mouse
    '  c += L*(c*.6 + al*vec3(.22,.12,.02));',
    '  float sp = pow(clamp(lum,0.,1.),6.)*smoothstep(.6,.95,noise(uv*90.+uTime*1.3));',  // glints on the brightest edges
    '  c += al*sp*vec3(.55,.45,.25)*(.4+band+L);',
    '  gl_FragColor = vec4(c, al);',
    '}'].join('\n');

  var LIGHT = HEAD + CAUST + [
    'void main(){',
    '  vec2 sc = gl_FragCoord.xy/uRes;',
    '  float ca = uRes.x/uRes.y;',                                                        // fill the frame like object-fit: cover, holding the petal in view
    '  vec2 s = ca > uImg ? vec2(1., uImg/ca) : vec2(ca/uImg, 1.);',
    '  s *= .84 + .16*uG;',                                                              // the scroll pulls the picture back, from close on the glass
    '  vec2 f = clamp(mix(vec2(.74,.60), vec2(.62,.5), uG), s*.5, 1.-s*.5);',
    '  vec2 uv = (sc-.5)*s + f;',
    '  float t = uTime;',
    '  vec2 flow = vec2(noise(uv*5.+vec2(t*.07,-t*.05)), noise(uv*5.+vec2(-t*.06,t*.08)+9.))-.5;',
    '  vec3 b = texture2D(uTex, uv).rgb;',
    '  float mx = max(b.r,max(b.g,b.b)), mn = min(b.r,min(b.g,b.b)); float sat = (mx-mn)/max(mx,1e-3);',
    '  float m = smoothstep(.16,.42,sat)*(1.-smoothstep(.62,.86,sat));',                  // the pool of light on the paper: not the bare paper, not the petal
    '  vec3 c = texture2D(uTex, uv + flow*.012*m).rgb;',
    '  float k = caust(uv*vec2(2.4,1.6)+flow*.10, t*.45 + uG*3.);',                       // the scroll stirs the light
    '  vec2 tl = sc-uLight; float L = exp(-dot(tl,tl)/.07)*(.25+.75*uTouch);',
    '  float d = dot(uv-vec2(.80,.68), vec2(-.78,-.62));',                                // how far down the cast, from the lip of the glass
    '  float wave = exp(-pow((d-(-.15+uG*1.3))*4.5, 2.));',                               // a wave of light runs down it with the scroll
    '  c += vec3(1.,.70,.28)*k*m*(.16+.16*uG+.4*wave+.6*L) + c*m*wave*.2 + c*L*.14;',
    '  gl_FragColor = vec4(c, 1.);',
    '}'].join('\n');

  function lit(canvas, src, frag){
    var gl = canvas.getContext('webgl', {premultipliedAlpha:true, antialias:false, alpha:true});
    if(!gl) return;
    function sh(type, s){ var o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o);
      if(!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['uTex','uRes','uLight','uTime','uP','uTouch','uImg','uG'].forEach(function(n){ U[n] = gl.getUniformLocation(prog, n); });
    var W = 0, H = 0, visible = false, running = false, t0 = performance.now();
    var light = [.5,.6], target = [.5,.6], touch = 0, touchTarget = 0, lastMove = -1e9;
    function resize(){
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.round(canvas.clientWidth*dpr); H = Math.round(canvas.clientHeight*dpr);
      if(canvas.width !== W || canvas.height !== H){ canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H); gl.uniform2f(U.uRes, W, H);
    }
    function point(e){
      if(!visible) return;
      var r = canvas.getBoundingClientRect();
      target[0] = (e.clientX-r.left)/r.width; target[1] = 1-(e.clientY-r.top)/r.height; touchTarget = 1; lastMove = performance.now();
    }
    function frame(now){
      running = false;
      if(!visible || document.hidden) return;
      var t = (now-t0)/1000;
      if(now-lastMove > 2600){ touchTarget = 0; target[0] = .5+.3*Math.sin(t*.23); target[1] = .55+.25*Math.sin(t*.31+1.1); }
      light[0] += (target[0]-light[0])*.07; light[1] += (target[1]-light[1])*.07; touch += (touchTarget-touch)*.05;
      if(Math.round(canvas.clientWidth*Math.min(window.devicePixelRatio || 1, 2)) !== W) resize();
      gl.uniform1f(U.uTime, still ? 8 : t); gl.uniform1f(U.uP, sceneP); gl.uniform1f(U.uG, glowP); gl.uniform1f(U.uTouch, touch); gl.uniform2f(U.uLight, light[0], light[1]);
      gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if(still && touch < .01 && !touchTarget) return;
      kick();
    }
    function kick(){ if(!running){ running = true; requestAnimationFrame(frame); } }
    function start(){
      resize();
      window.addEventListener('resize', resize);
      window.addEventListener('pointermove', point, {passive:true}); window.addEventListener('pointerdown', point, {passive:true});
      new IntersectionObserver(function(es){ visible = es[0].isIntersecting; if(visible) kick(); }, {threshold:0}).observe(canvas);
      document.addEventListener('visibilitychange', function(){ if(!document.hidden) kick(); });
    }
    var img = new Image();
    img.onload = function(){
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(U.uTex, 0); gl.uniform1f(U.uImg, img.naturalWidth/img.naturalHeight);
      canvas.parentNode.classList.add('gl'); start();
    };
    img.src = src;
  }
  Array.prototype.forEach.call(document.querySelectorAll('canvas[data-glass]'), function(c){ lit(c, c.getAttribute('data-glass'), GLASS); });
  Array.prototype.forEach.call(document.querySelectorAll('canvas[data-light]'), function(c){ lit(c, c.getAttribute('data-light'), LIGHT); });
})();
