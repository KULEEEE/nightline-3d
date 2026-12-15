'use strict';
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const get = id => document.getElementById(id);
const controls = document.querySelector('footer');
let w, h, focal, distance = 0, lane = 0, x = 0, active = false, last = 0;
let barriers = [];
const finish = 900;
function resize() {
  w = canvas.clientWidth; h = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = w * ratio; canvas.height = h * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  focal = Math.min(w * .94, h * .96);
}
function project([px, py, z]) {
  return [w / 2 + (px - x * .24) * focal / z, h * .42 + (3.4 - py) * focal / z];
}
function face(vertices, color) {
  ctx.beginPath();
  vertices.map(project).forEach(([a,b],i) => i ? ctx.lineTo(a,b) : ctx.moveTo(a,b));
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
function box(cx, y, z, width, height, depth, front, side, top) {
  const l = cx-width/2, r = cx+width/2, t = y+height, far = z+depth;
  const edge = cx > x*.24 ? l : r;
  face([[edge,y,z],[edge,y,far],[edge,t,far],[edge,t,z]],side);
  face([[l,t,z],[r,t,z],[r,t,far],[l,t,far]],top);
  face([[l,y,z],[r,y,z],[r,t,z],[l,t,z]],front);
}
function strip(l,r,z,end,color) {
  face([[l,0,z],[r,0,z],[r,0,end],[l,0,end]],color);
}
function draw() {
  const sky = ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#07122c'); sky.addColorStop(.42,'#9c5879');
  sky.addColorStop(.44,'#282142'); sky.addColorStop(1,'#0a1229');
  ctx.fillStyle=sky; ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#ffc599'; ctx.beginPath(); ctx.arc(w*.63,h*.38,Math.min(w,h)*.079,0,Math.PI*2); ctx.fill();
  for(let i=0;i<65;i++){
    ctx.fillStyle='#d6c8e0'; ctx.fillRect((i*0.618034%1)*w,(i*i*.1723%1)*h*.33,1.5,1.5);
  }
  strip(-4.8,4.8,1,260,'#1b233e');
  const first=Math.floor(distance/7);
  for(let i=first+34;i>=first;i--){
    const z=i*7-distance+1;
    if(z<1)continue;
    for(const sign of [-1,1]){
      const height=3+Math.abs(Math.sin(i*15.7+sign*3.6))*11;
      const bx=sign*(9+2*Math.cos(i*2.3+sign));
      box(bx,0,z,2.8,height,4,'#18213b','#24324f','#46526c');
      box(bx,height*.76,z-.01,2.4,.13,.01,'#a6b5bf','#627895','#cfdfe1');
      strip(sign*4.6,sign*4.75,z,z+7,'#6af4d6');
      strip(sign*1.5,sign*1.55,z,z+3,'#8a96b4');
    }
  }
  const gate = finish-distance+8;
  if(gate>1 && gate<200){
    box(-4.5,0,gate,.35,5,1,'#72ffd7','#316878','#b3ffe6');
    box(4.5,0,gate,.35,5,1,'#72ffd7','#316878','#b3ffe6');
    box(0,5,gate,9.35,.4,1,'#72ffd7','#316878','#b3ffe6');
  }
  for(let i=barriers.length-1;i>=0;i--){
    const b=barriers[i], z=b.at-distance+8;
    if(z<=1 || z>200)continue;
    box(b.lane*3,0,z,2.45,1.15,1,'#bb4359','#71394f','#ff8896');
    box(b.lane*3,.76,z-.02,2.44,.17,.01,'#ffcfab','#e18b91','#ffcfab');
  }
  face([[x-.32,.37,8],[x+.32,.37,8],[x,.30,7.25]],'#73ffe1');
  face([[x-.95,.32,8],[x,.97,10.2],[x,.53,8.25]],'#befbeb');
  face([[x+.95,.32,8],[x,.97,10.2],[x,.53,8.25]],'#4799ab');
}
function end(won) {
  active=false; controls.hidden=true; get('panel').hidden=false;
  get('title').textContent=won?'완주 성공!':'방벽 충돌';
  get('message').textContent=Math.floor(distance)+'m 주행';
  get('start').textContent='다시 달리기'; get('start').focus();
}
function start() {
  distance=0; lane=0; x=0; barriers=[];
  for(let at=36;at<finish-15;at+=28) barriers.push({at,lane:Math.floor(Math.random()*3)-1});
  active=true; last=performance.now(); get('panel').hidden=true; controls.hidden=false;
  get('hud').textContent='0 / 900 m';
}
function steer(dir){if(active)lane=Math.max(-1,Math.min(1,lane+dir));}
function frame(now){
  const dt=Math.max(0,Math.min((now-last)/1000,.05)); last=now;
  if(active){
    distance=Math.min(finish,distance+dt*(19+distance*.009));
    x+=(lane*3-x)*(1-Math.exp(-14*dt));
    get('hud').textContent=Math.floor(distance)+' / 900 m';
    if(barriers.some(b=>distance>=b.at-1 && distance<=b.at+1 && Math.abs(x-b.lane*3)<1.65))end(false);
    else if(distance>=finish)end(true);
  }
  draw(); requestAnimationFrame(frame);
}
get('start').onclick=start;
get('left').onclick=()=>steer(-1); get('right').onclick=()=>steer(1);
addEventListener('keydown',e=>{
  if(active && ['ArrowLeft','ArrowRight','a','d'].includes(e.key)){
    e.preventDefault(); if(!e.repeat)steer(['ArrowLeft','a'].includes(e.key)?-1:1);
  }
});
let touchX=0;
canvas.onpointerdown=e=>{touchX=e.clientX;canvas.setPointerCapture(e.pointerId);};
canvas.onpointerup=e=>{if(Math.abs(e.clientX-touchX)>22)steer(Math.sign(e.clientX-touchX));};
addEventListener('resize',resize); resize(); requestAnimationFrame(frame);
