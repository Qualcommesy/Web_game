/* ===================================================
   NINJA QUEST — Игровой JavaScript
   Браузерный 2D-платформер, 1024×768
   =================================================== */
 
/* ── Константы ─────────────────────────────────── */
const GW = 1024, GH = 704; // размер игрового поля (без HUD)
const GRAVITY   = 0.55;
const JUMP_F    = -13;
const PSPEED    = 5;
const GAME_DUR  = 120;  // секунд
const MAX_LIVES = 3;
 
/* ── Состояние игры ─────────────────────────────── */
const S = {
  screen:    'start',
  name:      '',
  testMode:  false,
  score:     0,
  lives:     MAX_LIVES,
  timeLeft:  GAME_DUR,
  paused:    false,
  muted:     false,
  fs:        16,
  over:      false,
  timerAcc:  0,
  lastTs:    0,
};
 
/* ── Клавиатура ─────────────────────────────────── */
const K = {};
window.addEventListener('keydown', e => {
  K[e.code] = true;
  if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyW'].includes(e.code))
    e.preventDefault();
  if (e.code === 'Space' && S.screen === 'game') togglePause();
});
window.addEventListener('keyup', e => { K[e.code] = false; });
 
/* ── Web Audio ──────────────────────────────────── */
let _actx = null;
function actx() {
  if (!_actx) _actx = new (window.AudioContext || window.webkitAudioContext)();
  return _actx;
}
function beep(freq, dur, type='square', vol=0.14) {
  if (S.muted) return;
  try {
    const c = actx(), o = c.createOscillator(), g = c.createGain();
    o.connect(g); g.connect(c.destination);
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.start(); o.stop(c.currentTime + dur);
  } catch(_) {}
}
const SFX = {
  jump()     { beep(440,.07); setTimeout(()=>beep(660,.1),50); },
  coin()     { beep(1000,.06); setTimeout(()=>beep(1300,.1),60); },
  hit()      { beep(120,.25,'sawtooth',.22); },
  stomp()    { [660,880,1100].forEach((f,i)=>setTimeout(()=>beep(f,.07),i*55)); },
  over()     { [440,330,220,160].forEach((f,i)=>setTimeout(()=>beep(f,.18,'sawtooth'),i*160)); },
  start()    { [330,440,550,660].forEach((f,i)=>setTimeout(()=>beep(f,.09),i*90)); },
  win()      { [523,659,784,1047].forEach((f,i)=>setTimeout(()=>beep(f,.12),i*100)); },
};
 
/* ── Спрайт-лист (offscreen canvas) ─────────────── */
const SS = document.createElement('canvas');
SS.width = 512; SS.height = 256;
const SC = SS.getContext('2d');
 
function buildSpriteSheet() {
  // Игрок: 6 кадров по 32×48, начало (0,0)
  for (let f = 0; f < 6; f++) drawPlayer(SC, f*32, 0, f);
  // Враг-слизень: 2 кадра по 32×28, начало (0,50)
  for (let f = 0; f < 2; f++) drawSlime(SC, f*32, 50, f);
  // Кристалл: 4 кадра по 20×20, начало (0,82)
  for (let f = 0; f < 4; f++) drawGem(SC, f*20, 82, f);
  // Плитка платформы 32×20, (0,106)
  drawPlatformTile(SC, 0, 106);
  // Плитка земли 32×32, (0,130)
  drawGroundTile(SC, 0, 130);
}
 
/* Нарисовать ниндзя-игрока */
function drawPlayer(ctx, sx, sy, frame) {
  const run = frame >= 1 && frame <= 3;
  const jmp = frame >= 4;
  const t   = run ? Math.sin(frame * 2.2) * 7 : 0;
  // Тень
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(sx+16,sy+46,9,3,0,0,Math.PI*2); ctx.fill();
  // Левая нога
  ctx.fillStyle = '#1a1a3e';
  ctx.fillRect(sx+7, sy+30, 6, 14+t);
  // Правая нога
  ctx.fillRect(sx+19, sy+30, 6, 14-t);
  // Обувь L
  ctx.fillStyle = '#0d0d26'; ctx.fillRect(sx+5, sy+41+t, 9,5);
  ctx.fillStyle = '#ff006e'; ctx.fillRect(sx+5, sy+44+t, 9,2);
  // Обувь R
  ctx.fillStyle = '#0d0d26'; ctx.fillRect(sx+18, sy+41-t, 9,5);
  ctx.fillStyle = '#ff006e'; ctx.fillRect(sx+18, sy+44-t, 9,2);
  // Туловище
  ctx.fillStyle = '#0f3460'; ctx.fillRect(sx+6, sy+16, 20,16);
  ctx.fillStyle = '#1a4a80'; ctx.fillRect(sx+9, sy+18, 7,10);
  // Пояс
  ctx.fillStyle = '#e94560'; ctx.fillRect(sx+6, sy+29, 20,3);
  ctx.fillStyle = '#ffd60a'; ctx.fillRect(sx+14,sy+29, 4,3);
  // Левая рука
  const aL = jmp ? -5 : run ? t*0.7 : 0;
  ctx.fillStyle = '#0f3460'; ctx.fillRect(sx+1, sy+18+aL, 6,10);
  ctx.fillStyle = '#f5a623'; ctx.fillRect(sx+1, sy+27+aL, 5,4);
  // Правая рука
  ctx.fillStyle = '#0f3460'; ctx.fillRect(sx+25, sy+18-aL, 6,10);
  ctx.fillStyle = '#f5a623'; ctx.fillRect(sx+26, sy+27-aL, 5,4);
  // Голова
  ctx.fillStyle = '#f5a623'; ctx.beginPath(); ctx.arc(sx+16,sy+9,8,0,Math.PI*2); ctx.fill();
  // Волосы
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(sx+16,sy+5,8,Math.PI,0); ctx.fill();
  ctx.fillRect(sx+8, sy+2, 16,4);
  // Повязка
  ctx.fillStyle = '#e94560'; ctx.fillRect(sx+8,sy+7,16,4);
  // Прорезь глаз
  ctx.fillStyle = '#e8d5b7'; ctx.fillRect(sx+10,sy+10,5,3); ctx.fillRect(sx+17,sy+10,5,3);
  ctx.fillStyle = '#00f5ff'; ctx.fillRect(sx+12,sy+10,2,3); ctx.fillRect(sx+19,sy+10,2,3);
  // Шарф
  ctx.fillStyle = '#aa0011'; ctx.fillRect(sx+9,sy+15,14,3); ctx.fillRect(sx+5,sy+17,5,7);
}
 
/* Враг — слизень */
function drawSlime(ctx, sx, sy, frame) {
  const sq = frame === 1 ? 3 : 0;
  ctx.fillStyle = '#00cc44';
  ctx.beginPath(); ctx.ellipse(sx+16,sy+15+sq,13,10-sq,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  ctx.beginPath(); ctx.ellipse(sx+11,sy+11+sq,4,3,-.3,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(sx+8,sy+11+sq,6,6); ctx.fillRect(sx+18,sy+11+sq,6,6);
  ctx.fillStyle = '#000'; ctx.fillRect(sx+10,sy+12+sq,4,4); ctx.fillRect(sx+20,sy+12+sq,4,4);
  ctx.fillStyle = '#ff0055'; ctx.fillRect(sx+11,sy+14+sq,1,1); ctx.fillRect(sx+21,sy+14+sq,1,1);
  ctx.fillStyle = '#009933';
  ctx.beginPath(); ctx.ellipse(sx+16,sy+23+sq,11,4,0,0,Math.PI); ctx.fill();
}
 
/* Кристалл */
function drawGem(ctx, sx, sy, frame) {
  const hue = 180 + frame * 15;
  ctx.fillStyle = `hsl(${hue},100%,55%)`;
  ctx.beginPath();
  ctx.moveTo(sx+10,sy+1); ctx.lineTo(sx+18,sy+1); ctx.lineTo(sx+20,sy+7);
  ctx.lineTo(sx+10,sy+20); ctx.lineTo(sx+0,sy+7); ctx.lineTo(sx+2,sy+1);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.4)';
  ctx.beginPath();
  ctx.moveTo(sx+10,sy+1); ctx.lineTo(sx+15,sy+1); ctx.lineTo(sx+10,sy+9); ctx.closePath(); ctx.fill();
  if (frame === 3) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(sx+9,sy-2,2,2); ctx.fillRect(sx+19,sy+4,2,2); ctx.fillRect(sx+0,sy+10,2,2);
  }
}
 
/* Плитка платформы */
function drawPlatformTile(ctx, sx, sy) {
  ctx.fillStyle = '#1a3a5c'; ctx.fillRect(sx,sy,32,20);
  ctx.fillStyle = '#00f5ff'; ctx.fillRect(sx,sy,32,3);
  ctx.fillStyle = '#2a5a8c'; ctx.fillRect(sx+2,sy+4,28,6);
  ctx.fillStyle = 'rgba(0,245,255,.1)';
  for (let i=0;i<32;i+=8) ctx.fillRect(sx+i,sy+3,1,17);
}
 
/* Плитка земли */
function drawGroundTile(ctx, sx, sy) {
  ctx.fillStyle = '#0a1628'; ctx.fillRect(sx,sy,32,32);
  ctx.fillStyle = '#1a3a5c'; ctx.fillRect(sx,sy,32,6);
  ctx.fillStyle = '#00f5ff'; ctx.fillRect(sx,sy,32,2);
  ctx.fillStyle = 'rgba(0,245,255,.07)';
  for (let x=0;x<32;x+=8) ctx.fillRect(sx+x,sy+2,1,30);
  for (let y=8;y<32;y+=8) ctx.fillRect(sx,sy+y,32,1);
}
 
/* ── Платформы ──────────────────────────────────── */
const PLATFORMS = [
  { x:0,   y:622, w:1024, h:82,  type:'g' }, // земля
  { x:55,  y:492, w:220,  h:20,  type:'p' },
  { x:360, y:402, w:200,  h:20,  type:'p' },
  { x:638, y:470, w:190,  h:20,  type:'p' },
  { x:168, y:322, w:170,  h:20,  type:'p' },
  { x:476, y:292, w:210,  h:20,  type:'p' },
  { x:790, y:362, w:170,  h:20,  type:'p' },
  { x:312, y:192, w:150,  h:20,  type:'p' },
  { x:595, y:202, w:175,  h:20,  type:'p' },
];
 
/* ── Игровые объекты (перезаполняются при старте) ─ */
let coins = [], enemies = [], parts = [], bgStars = [], bgOffset = 0;
 
/* Инициализация объектов уровня */
function initLevel() {
  // Кристаллы
  coins = [
    // На земле
    {x:180,y:600},{x:440,y:600},{x:680,y:600},{x:900,y:600},
    // Платф. 1 (y492)
    {x:90,y:468},{x:155,y:468},{x:235,y:468},
    // Платф. 2 (y402)
    {x:395,y:378},{x:455,y:378},{x:525,y:378},
    // Платф. 3 (y470)
    {x:672,y:446},{x:740,y:446},
    // Платф. 4 (y322)
    {x:195,y:298},{x:285,y:298},
    // Платф. 5 (y292)
    {x:510,y:268},{x:565,y:268},{x:645,y:268},
    // Платф. 6 (y362)
    {x:820,y:338},{x:895,y:338},
    // Высокие
    {x:345,y:168},{x:415,y:168},{x:630,y:178},{x:720,y:178},
  ].map(c=>({...c,w:20,h:20,got:false,af:0,at:0}));
 
  // Враги
  enemies = [
    {x:70,  y:594,w:32,h:28,vx:1.2,mn:30,  mx:260,af:0,at:0,alive:true,fr:true},
    {x:380, y:374,w:32,h:28,vx:1.0,mn:360, mx:540,af:0,at:0,alive:true,fr:true},
    {x:652, y:442,w:32,h:28,vx:1.3,mn:638, mx:800,af:0,at:0,alive:true,fr:true},
    {x:490, y:264,w:32,h:28,vx:0.9,mn:476, mx:665,af:0,at:0,alive:true,fr:true},
    {x:800, y:334,w:32,h:28,vx:1.1,mn:790, mx:935,af:0,at:0,alive:true,fr:true},
  ];
 
  parts = [];
  bgOffset = 0;
 
  // Звёзды фона
  bgStars = Array.from({length:130},()=>({
    x: Math.random()*GW, y: Math.random()*GH,
    r: Math.random()*1.6+.3,
    tw: Math.random()*Math.PI*2,
  }));
}
 
/* ── Игрок ──────────────────────────────────────── */
const P = {
  x:120, y:572, w:32, h:48,
  vx:0, vy:0, onG:false, fr:true,
  af:0, at:0, state:'idle',
  inv:false, invT:0, jc:0,
};
function resetPlayer() {
  Object.assign(P,{x:120,y:572,vx:0,vy:0,onG:false,fr:true,af:0,at:0,
    state:'idle',inv:false,invT:0,jc:0});
}
 
/* ── AABB пересечение ───────────────────────────── */
function hit(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;}
 
/* Разрешение коллизий с платформами */
function movePlatform(obj, dx, dy) {
  obj.x += dx; obj.y += dy;
  obj.onG = false;
  for (const p of PLATFORMS) {
    if (!hit(obj,p)) continue;
    const ox = Math.min(obj.x+obj.w,p.x+p.w)-Math.max(obj.x,p.x);
    const oy = Math.min(obj.y+obj.h,p.y+p.h)-Math.max(obj.y,p.y);
    if (oy < ox) {               // вертикальное столкновение
      if (obj.y+obj.h/2 < p.y+p.h/2) { obj.y=p.y-obj.h; obj.vy=0; obj.onG=true; obj.jc=0; }
      else                             { obj.y=p.y+p.h;   obj.vy=0; }
    } else {                     // горизонтальное
      obj.x = obj.x+obj.w/2 < p.x+p.w/2 ? p.x-obj.w : p.x+p.w;
      obj.vx = 0;
    }
  }
  if (obj.x<0)        { obj.x=0;        obj.vx=0; }
  if (obj.x+obj.w>GW) { obj.x=GW-obj.w; obj.vx=0; }
  return obj.y > GH+60; // упал вниз
}
 
/* ── Обновление игрока ──────────────────────────── */
function updatePlayer(dt) {
  if (S.paused || S.over) return;
  const left  = K.ArrowLeft  || K.KeyA;
  const right = K.ArrowRight || K.KeyD;
  const jump  = K.ArrowUp    || K.KeyW || K.KeyZ;
 
  if      (left)  { P.vx=-PSPEED; P.fr=false; }
  else if (right) { P.vx= PSPEED; P.fr=true;  }
  else            { P.vx *= .74; }
 
  if (jump && P.onG && P.jc===0) {
    P.vy = JUMP_F; P.jc=1; SFX.jump();
  }
  P.vy = Math.min(P.vy + GRAVITY, 18);
 
  const fell = movePlatform(P, P.vx, P.vy);
  if (fell) {
    resetPlayer();
    if (!S.testMode) takeDamage();
    return;
  }
 
  P.at += dt;
  if (P.at >= 100) { P.at=0; P.af=(P.af+1)%6; }
  P.state = P.onG ? (Math.abs(P.vx)>.5 ? 'run':'idle') : 'jump';
 
  if (P.inv) { P.invT-=dt; if(P.invT<=0) P.inv=false; }
}
 
/* Получение урона */
function takeDamage() {
  if (P.inv) return;
  S.lives = Math.max(0, S.lives-1);
  SFX.hit();
  spawnParts(P.x+16,P.y+24,'#ff006e',10);
  updateLives();
  if (S.lives<=0 && !S.testMode) { endGame('dead'); return; }
  P.inv=true; P.invT=2200;
}
 
/* ── Обновление врагов ──────────────────────────── */
function updateEnemies(dt) {
  if (S.paused || S.over) return;
  for (const e of enemies) {
    if (!e.alive) continue;
    e.x += e.vx;
    if (e.x<=e.mn)    { e.vx=Math.abs(e.vx);  e.fr=true; }
    if (e.x+e.w>=e.mx){ e.vx=-Math.abs(e.vx); e.fr=false; }
    e.at+=dt; if(e.at>=280){e.at=0;e.af=1-e.af;}
 
    if (!P.inv && hit(P,e)) {
      if (P.vy>0 && P.y+P.h < e.y+e.h/2+10) {
        // Прыжок на врага
        e.alive=false; P.vy=-9;
        S.score+=50; updateScore();
        SFX.stomp();
        spawnParts(e.x+16,e.y+14,'#39ff14',12);
        floatText(e.x,e.y-8,'+50','#39ff14');
      } else if (!S.testMode) {
        takeDamage();
        P.vx = P.x>e.x ? 7:-7; P.vy=-6;
      }
    }
  }
}
 
/* ── Обновление кристаллов ──────────────────────── */
function updateCoins(dt) {
  if (S.over) return;
  let allGot = true;
  for (const c of coins) {
    if (!c.got) {
      allGot = false;
      c.at+=dt; if(c.at>=140){c.at=0;c.af=(c.af+1)%4;}
      if (!S.paused && hit(P,c)) {
        c.got=true; S.score+=10; updateScore(); SFX.coin();
        spawnParts(c.x+10,c.y+10,'#00f5ff',6);
        floatText(c.x,c.y-6,'+10','#00f5ff');
      }
    }
  }
  // Победа — все кристаллы собраны
  if (allGot && !S.testMode) endGame('win');
}
 
/* ── Частицы ────────────────────────────────────── */
function spawnParts(x,y,col,n=8) {
  for (let i=0;i<n;i++) {
    const a = Math.PI*2*i/n + Math.random()*.6;
    const s = 2+Math.random()*4;
    parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-2,life:1,decay:.022+Math.random()*.02,sz:3+Math.random()*4,col});
  }
}
function floatText(x,y,txt,col) {
  parts.push({x,y,vx:0,vy:-1,life:1,decay:.014,sz:0,col,txt});
}
function updateParts(dt) {
  for (let i=parts.length-1;i>=0;i--) {
    const p=parts[i];
    p.life-=p.decay; if(p.life<=0){parts.splice(i,1);continue;}
    p.y+=p.vy; p.x+=p.vx;
    if (!p.txt) p.vy+=.12;
  }
}
 
/* ── Отрисовка ──────────────────────────────────── */
function render(ts) {
  const cv=document.getElementById('game-canvas');
  const ctx=cv.getContext('2d');
  ctx.clearRect(0,0,GW,GH);
 
  // Небо
  const sky=ctx.createLinearGradient(0,0,0,GH);
  sky.addColorStop(0,'#020215'); sky.addColorStop(.65,'#08082a'); sky.addColorStop(1,'#060618');
  ctx.fillStyle=sky; ctx.fillRect(0,0,GW,GH);
 
  // Звёзды (анимируются всегда, включая паузу)
  for (const s of bgStars) {
    s.tw+=.025;
    ctx.globalAlpha=.35+.35*Math.sin(s.tw);
    ctx.fillStyle='#aaddff';
    ctx.beginPath(); ctx.arc(s.x,s.y,s.r,0,Math.PI*2); ctx.fill();
  }
  ctx.globalAlpha=1;
 
  // Прокручивающийся городской фон (анимируется всегда)
  bgOffset = (bgOffset + .25) % (GW+200);
  drawCityLayer(ctx, bgOffset, .25, 'rgba(8,14,40,.9)', 'rgba(0,140,200,.1)', 160,260,14);
  drawCityLayer(ctx, bgOffset*.6,  .5,  'rgba(12,22,55,.8)', 'rgba(0,220,255,.08)', 100,160,10);
 
  // Сканлайны
  ctx.fillStyle='rgba(0,0,0,.04)';
  for(let y=0;y<GH;y+=4) ctx.fillRect(0,y,GW,2);
 
  // Платформы
  for (const p of PLATFORMS) {
    if (p.type==='g') {
      for(let x=p.x;x<p.x+p.w;x+=32)
        for(let y=p.y;y<p.y+p.h;y+=32)
          ctx.drawImage(SS,0,130,32,32,x,y,Math.min(32,p.x+p.w-x),Math.min(32,p.y+p.h-y));
    } else {
      for(let x=p.x;x<p.x+p.w;x+=32)
        ctx.drawImage(SS,0,106,32,20,x,p.y,Math.min(32,p.x+p.w-x),20);
    }
  }
 
  // Кристаллы
  for (const c of coins) {
    if (!c.got) ctx.drawImage(SS,c.af*20,82,20,20,c.x,c.y,20,20);
  }
 
  // Враги
  for (const e of enemies) {
    if (!e.alive) continue;
    ctx.save();
    if (!e.fr) { ctx.translate(e.x+e.w,e.y); ctx.scale(-1,1); ctx.drawImage(SS,e.af*32,50,32,28,0,0,32,28); }
    else       { ctx.drawImage(SS,e.af*32,50,32,28,e.x,e.y,32,28); }
    ctx.restore();
  }
 
  // Игрок (мигает при неуязвимости)
  if (!P.inv || Math.floor(ts/90)%2===0) {
    const fi = P.state==='idle'?0: P.state==='run'?1+P.af%3:4+P.af%2;
    ctx.save();
    if (!P.fr) { ctx.translate(P.x+P.w,P.y); ctx.scale(-1,1); ctx.drawImage(SS,fi*32,0,32,48,0,0,32,48); }
    else       { ctx.drawImage(SS,fi*32,0,32,48,P.x,P.y,32,48); }
    ctx.restore();
  }
 
  // Частицы
  for (const p of parts) {
    ctx.globalAlpha = p.life;
    if (p.txt) {
      ctx.fillStyle=p.col;
      ctx.font=`8px 'Press Start 2P'`;
      ctx.fillText(p.txt,p.x,p.y);
    } else {
      ctx.fillStyle=p.col;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.sz*p.life,0,Math.PI*2); ctx.fill();
    }
  }
  ctx.globalAlpha=1;
 
  // Счётчик кристаллов (маленький)
  const got=coins.filter(c=>c.got).length;
  ctx.fillStyle='rgba(0,245,255,.35)';
  ctx.font=`7px 'Press Start 2P'`;
  ctx.fillText(`💎 ${got}/${coins.length}`,10,20);
}
 
/* Нарисовать слой города */
function drawCityLayer(ctx, off, speed, bg, win, minH, maxH, count) {
  for (let i=0;i<count;i++) {
    const bw=35+((i*31)%55); const bh=minH+((i*47)%maxH);
    const bx=((i*120+off*speed)%(GW+150))-50;
    const by=GH-bh;
    ctx.fillStyle=bg; ctx.fillRect(bx,by,bw,bh);
    // Окна
    for(let wy=by+10;wy<GH;wy+=14)
      for(let wx=bx+5;wx<bx+bw-5;wx+=11)
        if((wx+wy)%7<4 || Math.sin(wx*.25+wy*.13+off*.003)>.2){
          ctx.fillStyle=win; ctx.fillRect(wx,wy,5,7);
        }
  }
}
 
/* ── Игровой цикл ───────────────────────────────── */
let _animId=null;
 
function gameLoop(ts) {
  if (!S.lastTs) S.lastTs=ts;
  const dt=Math.min(ts-S.lastTs,50);
  S.lastTs=ts;
 
  if (!S.paused && !S.over) {
    // Таймер (в тестовом режиме не убывает)
    if (!S.testMode) {
      S.timerAcc+=dt;
      while(S.timerAcc>=1000){
        S.timerAcc-=1000; S.timeLeft=Math.max(0,S.timeLeft-1);
        updateTimer();
        if(S.timeLeft<=0){endGame('time');return;}
      }
    }
    updatePlayer(dt);
    updateEnemies(dt);
    updateCoins(dt);
  }
  updateParts(dt);
  render(ts);
  if (S.screen==='game') _animId=requestAnimationFrame(gameLoop);
}
 
/* ── Конец игры ─────────────────────────────────── */
function endGame(reason) {
  if (S.over) return;
  S.over=true; S.paused=false;
  document.getElementById('pause-over').classList.remove('vis');
  if (reason==='win')  SFX.win();
  else if(reason==='dead'||reason==='time') SFX.over();
  if (!S.testMode) saveScore(S.name,S.score);
  setTimeout(()=>switchScreen('game','end'),1200);
}
 
/* ── Пауза ──────────────────────────────────────── */
function togglePause() {
  if (S.over || S.screen!=='game') return;
  S.paused=!S.paused;
  document.getElementById('pause-over').classList.toggle('vis',S.paused);
  document.getElementById('btn-pause').textContent=S.paused?'▶ ПРОДОЛЖИТЬ':'⏸ ПАУЗА';
  if (!S.paused) S.lastTs=performance.now();
}
 
/* ── Таблица рекордов ───────────────────────────── */
function saveScore(name,score) {
  let arr=[]; try{arr=JSON.parse(localStorage.getItem('nq_scores')||'[]');}catch(_){}
  arr.push({name,score,d:new Date().toLocaleDateString('ru-RU')});
  arr.sort((a,b)=>b.score-a.score);
  localStorage.setItem('nq_scores',JSON.stringify(arr.slice(0,50)));
}
function getScores() {
  try{return JSON.parse(localStorage.getItem('nq_scores')||'[]');}catch(_){return [];}
}
function buildLeaderboard() {
  const all=getScores(), top10=all.slice(0,10);
  const tbody=document.getElementById('lb-body');
  tbody.innerHTML='';
  const rank=all.findIndex(s=>s.name===S.name&&s.score===S.score)+1;
  const inTop=rank>=1&&rank<=10;
 
  top10.forEach((s,i)=>{
    const isCur=s.name===S.name&&s.score===S.score&&i===rank-1;
    const tr=document.createElement('tr');
    tr.className=`r${i+1}${isCur?' me':''}`;
    tr.innerHTML=`<td>${i+1}${i===0?'🥇':i===1?'🥈':i===2?'🥉':''}</td><td>${escHtml(s.name)}</td><td>${s.score}</td>`;
    tbody.appendChild(tr);
  });
 
  if (!inTop&&rank>0) {
    const sep=document.createElement('tr'); sep.className='lb-sep';
    sep.innerHTML='<td colspan="3"><hr></td>'; tbody.appendChild(sep);
    const tr=document.createElement('tr'); tr.className='me';
    tr.innerHTML=`<td>${rank}</td><td>${escHtml(S.name)}</td><td>${S.score}</td>`;
    tbody.appendChild(tr);
  }
}
function escHtml(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 
/* ── Обновление HUD ─────────────────────────────── */
function updateScore() {
  document.getElementById('score-val').textContent=S.score;
  const el=document.getElementById('score-val');
  el.style.transform='scale(1.35)'; el.style.transition='transform .15s';
  setTimeout(()=>el.style.transform='scale(1)',150);
}
function updateTimer() {
  const el=document.getElementById('timer-val');
  const m=String(Math.floor(S.timeLeft/60)).padStart(2,'0');
  const s=String(S.timeLeft%60).padStart(2,'0');
  el.textContent=`${m}:${s}`;
  el.classList.toggle('urgent',S.timeLeft<=30);
}
function updateLives() {
  document.querySelectorAll('.heart').forEach((h,i)=>h.classList.toggle('lost',i>=S.lives));
}
 
/* ── Переходы между экранами ───────────────────── */
function switchScreen(from, to) {
  const sf=document.getElementById(`s-${from}`);
  const st=document.getElementById(`s-${to}`);
  sf.classList.add('leaving');
  sf.classList.remove('active');
  setTimeout(()=>{
    sf.classList.remove('leaving');
    st.classList.add('active');
    S.screen=to;
    if (to==='game')  enterGame();
    if (to==='end')   enterEnd();
    if (to==='start') enterStart();
  },500);
}
 
/* ── Вход на экраны ─────────────────────────────── */
function enterStart() {
  document.getElementById('inp-name').value='';
  document.getElementById('btn-start').disabled=true;
  document.getElementById('name-err').classList.remove('vis');
  initBgCanvas('start-bg', _startParts); startBgAnim('start-bg',_startParts);
  revealInstructions();
}
 
function enterGame() {
  // Сброс состояния
  Object.assign(S,{score:0,lives:MAX_LIVES,timeLeft:GAME_DUR,paused:false,over:false,timerAcc:0,lastTs:0,testMode:S.name.toLowerCase()==='tester'});
  resetPlayer(); initLevel();
  updateScore(); updateLives(); updateTimer();
  document.getElementById('pause-over').classList.remove('vis');
  document.getElementById('btn-pause').textContent='⏸ ПАУЗА';
 
  // Имя игрока в HUD
  const nameEl=document.getElementById('hud-name');
  const testBadge=document.getElementById('test-badge');
  if (S.testMode) { nameEl.textContent='🔧 DEV MODE'; testBadge.style.display='inline'; }
  else            { nameEl.textContent=S.name.substring(0,14); testBadge.style.display='none'; }
 
  // Обратный отсчёт перед стартом
  if (_animId) cancelAnimationFrame(_animId);
  startCountdown();
}
 
function startCountdown() {
  const over=document.getElementById('countdown-over');
  const num=document.getElementById('countdown-num');
  over.classList.add('vis');
  let count=3;
  num.textContent=count;
  SFX.start();
  const tick=()=>{
    count--;
    if (count===0) { num.textContent='GO!'; setTimeout(()=>{over.classList.remove('vis');_animId=requestAnimationFrame(gameLoop);},600);}
    else           { num.textContent=count; num.style.animation='none'; void num.offsetWidth; num.style.animation='numPop .6s ease-out'; setTimeout(tick,800); }
  };
  setTimeout(tick,800);
}
 
function enterEnd() {
  // Стоп игрового цикла
  if (_animId) { cancelAnimationFrame(_animId); _animId=null; }
  const won=coins.length>0&&coins.filter(c=>c.got).length===coins.length;
  document.getElementById('end-title').textContent=
    S.lives<=0?'💀 ИГРА ОКОНЧЕНА': S.timeLeft<=0?'⏱ ВРЕМЯ ВЫШЛО!':'🏆 ПОБЕДА!';
  document.getElementById('end-score').textContent=`Ваш результат: ${S.score} очков`;
  buildLeaderboard();
  initBgCanvas('end-bg',_endParts); startBgAnim('end-bg',_endParts);
}
 
/* ── Фоновая анимация (старт/финиш) ─────────────── */
const _startParts=[], _endParts=[];
let _startAnimId=null, _endAnimId=null;
 
function initBgCanvas(id, arr) {
  const cv=document.getElementById(id);
  cv.width=1024; cv.height=768;
  arr.length=0;
  for(let i=0;i<90;i++) arr.push({
    x:Math.random()*1024, y:Math.random()*768,
    vx:(Math.random()-.5)*.5, vy:(Math.random()-.5)*.5,
    r:Math.random()*2+.4, a:Math.random()*.8+.2,
    col:Math.random()>.5?'#00f5ff':'#ff006e',
  });
}
 
function startBgAnim(id, arr) {
  // Останавливаем предыдущую
  if (id==='start-bg' && _startAnimId) { cancelAnimationFrame(_startAnimId); _startAnimId=null; }
  if (id==='end-bg'   && _endAnimId)   { cancelAnimationFrame(_endAnimId);   _endAnimId=null;   }
 
  const cv=document.getElementById(id);
  let active=true;
 
  function loop(ts) {
    if (!active) return;
    const ctx=cv.getContext('2d');
    // Фон
    const g=ctx.createRadialGradient(512,384,50,512,384,600);
    g.addColorStop(0,'#0d0d2b'); g.addColorStop(1,'#020210');
    ctx.fillStyle=g; ctx.fillRect(0,0,1024,768);
    // Сетка
    ctx.strokeStyle='rgba(0,245,255,.04)'; ctx.lineWidth=1;
    for(let x=0;x<1024;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,768);ctx.stroke();}
    for(let y=0;y<768;y+=40) {ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1024,y);ctx.stroke();}
    // Частицы
    for (const p of arr) {
      p.x+=p.vx; p.y+=p.vy;
      if(p.x<0)p.x=1024; if(p.x>1024)p.x=0;
      if(p.y<0)p.y=768;  if(p.y>768) p.y=0;
      ctx.globalAlpha=p.a*(.5+.5*Math.sin(ts*.002+p.x*.01));
      ctx.fillStyle=p.col; ctx.shadowBlur=6; ctx.shadowColor=p.col;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha=1; ctx.shadowBlur=0;
    const rid=requestAnimationFrame(loop);
    if (id==='start-bg') _startAnimId=rid;
    else                 _endAnimId=rid;
  }
  const rid=requestAnimationFrame(loop);
  if (id==='start-bg') _startAnimId=rid;
  else                 _endAnimId=rid;
  // Остановка при смене экрана
  const check=setInterval(()=>{
    if ((id==='start-bg'&&S.screen!=='start')||(id==='end-bg'&&S.screen!=='end'))
      {active=false;clearInterval(check);}
  },500);
}
 
/* ── Анимация инструкций ─────────────────────────── */
function revealInstructions() {
  for(let i=0;i<5;i++) {
    const el=document.getElementById(`ir${i}`);
    if (el) { el.classList.remove('vis'); setTimeout(()=>el.classList.add('vis'),400+i*220); }
  }
}
 
/* ── Размер шрифта ──────────────────────────────── */
function changeFont(d) {
  S.fs=Math.max(12,Math.min(24,S.fs+d));
  document.documentElement.style.fontSize=S.fs+'px';
}
 
/* ── Инициализация UI ───────────────────────────── */
function initUI() {
  // Поле имени + кнопка старта
  const inp=document.getElementById('inp-name');
  const btn=document.getElementById('btn-start');
  inp.addEventListener('input',()=>{
    const v=inp.value.trim();
    btn.disabled=!v;
    document.getElementById('name-err').classList.toggle('vis',!v&&inp.value.length>0);
  });
  inp.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!btn.disabled) btn.click(); });
  btn.addEventListener('click',()=>{
    const name=inp.value.trim();
    if(!name){document.getElementById('name-err').classList.add('vis');return;}
    S.name=name;
    switchScreen('start','game');
  });
 
  // Пауза
  document.getElementById('btn-pause').addEventListener('click',togglePause);
 
  // Звук
  document.getElementById('btn-sound').addEventListener('click',()=>{
    S.muted=!S.muted;
    const b=document.getElementById('btn-sound');
    b.textContent=S.muted?'🔇':'🔊'; b.classList.toggle('muted',S.muted);
  });
 
  // Размер шрифта
  document.getElementById('btn-f-up').addEventListener('click',()=>changeFont(2));
  document.getElementById('btn-f-dn').addEventListener('click',()=>changeFont(-2));
 
  // Играть снова
  document.getElementById('btn-again').addEventListener('click',()=>switchScreen('end','start'));
}
 
/* ── Запуск ─────────────────────────────────────── */
function boot() {
  buildSpriteSheet();
  initUI();
  initBgCanvas('start-bg',_startParts);
  startBgAnim('start-bg',_startParts);
  revealInstructions();
}
 
boot();