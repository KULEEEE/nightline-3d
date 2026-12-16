import * as T from './vendor/engine.js';
import {buildCity,texture} from './city.js';

const finish=1500, spacing=3.5;
const speedAt=progress=>32+26*progress;
const get=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'), controls=document.querySelector('footer');
let distance=0, lane=0, active=false, previousTime=0, obstacles=[], car;
const scene=new T.Scene();
scene.fog=new T.FogExp2(0x383d50,.012);
canvas.style.background='linear-gradient(#10192c 0%,#323b55 38%,#685660 57%,#333a48 78%)';
const camera=new T.PerspectiveCamera(60,1,.15,340);
const loader=new T.GLTFLoader();
const amber=new T.MeshBasicMaterial({color:0xffae32});
function box(parent,x,y,z,w,h,d,material){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
async function model(path,axis,size,rotation){
  const group=(await loader.loadAsync(path)).scene;
  group.rotation.y=rotation;
  const bounds=new T.Box3().setFromObject(group);
  const scale=size/bounds.getSize(new T.Vector3())[axis];
  group.scale.setScalar(scale);
  const center=bounds.getCenter(new T.Vector3());
  group.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  const wrapper=new T.Group();wrapper.add(group);return wrapper;
}
function start(){
  distance=0;lane=0;car.position.x=0;car.rotation.z=0;
  obstacles=[];
  let previousSafe=0;
  for(let at=36;at<finish-14;){
    const progress=at/finish;
    const safe=(previousSafe+1+Math.floor(Math.random()*2))%3;
    const blocked=[0,1,2].filter(l=>l!==safe);
    if(Math.random()<.48*(1-progress))blocked.splice(Math.floor(Math.random()*2),1);
    for(const l of blocked)obstacles.push({at,lane:l-1});
    const speed=speedAt(progress);
    at+=speed*(1.38-.52*progress+.12*Math.random()+.12*Math.abs(safe-previousSafe));
    previousSafe=safe;
  }
  active=true;previousTime=performance.now();get('panel').hidden=true;controls.hidden=false;
  get('hud').textContent='0 / 1,500 m';
}
function end(won){
  active=false;controls.hidden=true;get('panel').hidden=false;
  get('title').textContent=won?'완주 성공!':'방벽 충돌';
  get('message').textContent=Math.floor(distance).toLocaleString('ko-KR')+'m 주행';
  get('start').textContent='다시 달리기';get('start').focus();
}
function steer(dir){if(active)lane=Math.max(-1,Math.min(1,lane+dir));}
function bind(){
  get('start').onclick=start;get('left').onclick=()=>steer(-1);get('right').onclick=()=>steer(1);
  addEventListener('keydown',e=>{
    if(active && ['ArrowLeft','ArrowRight','a','d'].includes(e.key)){
      e.preventDefault();if(!e.repeat)steer(['ArrowLeft','a'].includes(e.key)?-1:1);
    }
  });
  let touchX=0;
  canvas.onpointerdown=e=>{touchX=e.clientX;canvas.setPointerCapture(e.pointerId);};
  canvas.onpointerup=e=>{if(Math.abs(e.clientX-touchX)>20)steer(Math.sign(e.clientX-touchX));};
}
function makeBarrier(){
  const barrier=new T.Group();
  const grain=texture(256,128,(c,w,h)=>{
    c.fillStyle='#928e88';c.fillRect(0,0,w,h);
    for(let i=0;i<9000;i++){
      c.fillStyle=Math.random()<.5?'#39383355':'#eee9dc55';
      c.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1);
    }
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  const section=new T.Shape();
  section.moveTo(-.52,.05);section.lineTo(.52,.05);section.lineTo(.52,.25);
  section.lineTo(.25,.68);section.lineTo(.19,1.28);section.lineTo(-.19,1.28);
  section.lineTo(-.25,.68);section.lineTo(-.52,.25);section.closePath();
  const concrete=new T.MeshStandardMaterial({map:grain,bumpMap:grain,bumpScale:.023,roughness:.86});
  const body=new T.ExtrudeGeometry(section,{depth:2.72,bevelThickness:.035,bevelSize:.035,bevelSegments:1});
  body.translate(0,0,-1.36);body.rotateY(Math.PI/2);
  barrier.add(new T.Mesh(body,concrete));
  const hazard=new T.MeshStandardMaterial({roughness:.31,map:texture(256,50,c=>{
    c.fillStyle='#ffe8b2';c.fillRect(0,0,256,50);c.fillStyle='#ce4c24';
    for(let x=-50;x<260;x+=58){
      c.beginPath();c.moveTo(x,50);c.lineTo(x+28,50);c.lineTo(x+65,0);c.lineTo(x+37,0);c.fill();
    }
  })});
  box(barrier,0,.99,.25,2.64,.32,.07,hazard);
  for(const side of [-1,1])box(barrier,side*1.04,1.33,0,.18,.10,.13,amber);
  return barrier;
}
async function init(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setClearColor(0,0);
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.fov=w<h?68:53;camera.updateProjectionMatrix();
  }
  resize();addEventListener('resize',resize);
  scene.add(new T.HemisphereLight(0xffecdc,0x8c9ac3,.95));
  const light=new T.DirectionalLight(0xffdfb3,1.35);light.position.set(-6,11,5);scene.add(light);
  const updateCity=buildCity(scene);
  const [vehicle,sky]=await Promise.all([
    model('assets/car/concept.glb','z',4.3,Math.PI),
    new T.RGBELoader().loadAsync('assets/sky/rooftop.hdr')
  ]);
  sky.mapping=T.EquirectangularReflectionMapping;
  scene.environment=sky;scene.environmentIntensity=.72;
  car=vehicle;scene.add(car);
  for(const side of [-1,1]){
    const beam=new T.SpotLight(0xfff0d5,380,55,.38,.65,1.5);
    beam.position.set(side*.72,.62,-1.92);
    beam.target.position.set(side*1.15,.12,-14);
    car.add(beam,beam.target);
  }
  const barrier=makeBarrier();
  const pool=Array.from({length:20},()=>{const b=barrier.clone();scene.add(b);return b;});
  const gate=new T.Group();scene.add(gate);
  const mint=new T.MeshBasicMaterial({color:0x94ded8});
  for(const side of [-1,1])box(gate,side*5.75,2.6,0,.18,5.2,.2,mint);
  box(gate,0,5.2,0,11.7,.32,.25,mint);
  const shadow=new T.Mesh(new T.PlaneGeometry(2.95,5.4),new T.MeshBasicMaterial({map:texture(96,128,(c,w,h)=>{
    c.scale(w,h);const g=c.createRadialGradient(.5,.5,.12,.5,.5,.5);
    g.addColorStop(0,'#040712ee');g.addColorStop(.76,'#040712aa');g.addColorStop(1,'#04071200');c.fillStyle=g;c.fillRect(0,0,1,1);
  }),transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.036;scene.add(shadow);
  function frame(now){
    const dt=Math.max(0,Math.min((now-previousTime)/1000,.06));previousTime=now;
    if(active){
      const before=distance;
      distance=Math.min(finish,distance+dt*speedAt(distance/finish));
      car.position.x+=(lane*spacing-car.position.x)*(1-Math.exp(-12*dt));
      car.rotation.z=(lane*spacing-car.position.x)*-.045;
      get('hud').textContent=Math.floor(distance).toLocaleString('ko-KR')+' / 1,500 m';
      if(obstacles.some(b=>distance>=b.at-2.2 && before<=b.at+2.1 && Math.abs(car.position.x-b.lane*spacing)<2.12))end(false);
      else if(distance>=finish)end(true);
    }
    updateCity(distance);shadow.position.x=car.position.x;
    const visible=obstacles.filter(b=>b.at-distance>=-11 && b.at-distance<185);
    pool.forEach((mesh,i)=>{
      const b=visible[i];mesh.visible=!!b;
      if(b)mesh.position.set(b.lane*spacing,0,distance-b.at);
    });
    gate.position.z=distance-finish;gate.visible=gate.position.z>-175;
    const portrait=camera.aspect<1;
    const cameraZ=portrait?10.8:8.3;
    camera.position.set(car.position.x*.32,portrait?4.8:3.5,cameraZ);
    camera.lookAt(car.position.x*.20,1.1,-15);
    renderer.render(scene,camera);requestAnimationFrame(frame);
  }
  obstacles=[{at:34,lane:-1},{at:34,lane:0},{at:65,lane:1}];
  bind();get('start').disabled=false;get('start').textContent='주행 시작';requestAnimationFrame(frame);
}
init().catch(error=>{
  console.error(error);get('message').textContent='3D 화면을 준비할 수 없어. WebGL을 지원하는 브라우저에서 다시 열어줘.';
  get('start').textContent='다시 불러오기';get('start').disabled=false;get('start').onclick=()=>location.reload();
});
