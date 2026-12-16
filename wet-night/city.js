import * as T from './vendor/engine.js';

export function texture(width,height,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  paint(canvas.getContext('2d'),width,height);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}
const basic=color=>new T.MeshBasicMaterial({color});
const mapped=map=>new T.MeshBasicMaterial({map});
let seed=73132;
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}

function facade(id) {
  function load(channel, colorSpace='') {
    const image=new Image();
    const map=new T.CanvasTexture(image);
    map.colorSpace=colorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=4;
    image.onload=()=>{map.needsUpdate=true;};
    image.src=new URL(`./assets/facades/${id}-${channel}.jpg`,import.meta.url);
    return map;
  }
  return new T.MeshStandardMaterial({
    map:load('Color',T.SRGBColorSpace), normalMap:load('NormalGL'),
    roughnessMap:load('Roughness'), roughness:.88, metalness:.18,
    emissive:0xffffff, emissiveMap:load('Emission',T.SRGBColorSpace),
    emissiveIntensity:.85, envMapIntensity:.55
  });
}
export function buildCity(scene){
  const root=new T.Group(), batches=new Map();
  const cube=new T.BoxGeometry(), plane=new T.PlaneGeometry();
  function shape(geo,mat,x,y,z,w,h,d,rotation=0){
    const geometry=geo.clone().scale(w,h,d).rotateY(rotation).translate(x,y,z);
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(geometry);
  }
  const block=(mat,x,y,z,w,h,d)=>shape(cube,mat,x,y,z,w,h,d);
  const asphalt=texture(512,1024,(c,w,h)=>{
    c.fillStyle='#252d3a';c.fillRect(0,0,w,h);
    for(let i=0;i<31000;i++){
      c.fillStyle=random()<.5?'#030a1828':'#8c98ac18';
      c.fillRect(random()*w,random()*h,random()*2+1,random()*3+1);
    }
    for(let i=0;i<1450;i++){
      const side=random()<.5, offset=random()**2*.41;
      c.fillStyle=side?'rgba(246,169,105,.095)':'rgba(121,189,211,.095)';
      c.fillRect((side?offset:1-offset)*w,random()*h,1+random()*4,2+random()*35);
    }
  });
  asphalt.wrapT=T.RepeatWrapping;asphalt.repeat.y=12;
  const pavement=basic('#49505a'),curb=basic('#93969a'),stripe=new T.MeshStandardMaterial({color:'#cfcbba',roughness:.38});
  const dampness=texture(128,256,(c,w,h)=>{
    c.fillStyle='#818181';c.fillRect(0,0,w,h);
    for(let i=0;i<250;i++){
      const x=random()*w,y=random()*h,r=2+random()*11;
      const patch=c.createRadialGradient(x,y,0,x,y,r);
      patch.addColorStop(0,'#343434');patch.addColorStop(1,'#34343400');
      c.fillStyle=patch;c.fillRect(x-r,y-r,r*2,r*2);
    }
  });
  dampness.colorSpace='';dampness.wrapT=T.RepeatWrapping;dampness.repeat.y=12;
  const wetRoad=new T.MeshStandardMaterial({map:asphalt,roughness:.8,roughnessMap:dampness,metalness:.12,envMapIntensity:.55});
  block(wetRoad,0,-.12,-96,12,.24,192);
  const walls=['011','013'].map(facade);
  function towerWall(x,y,z,w,h,d){
    const material=walls[Math.floor(random()*walls.length)];
    const geometry=cube.clone();
    const {uv,normal}=geometry.attributes;
    const offset=random();
    for(let i=0;i<uv.count;i++){
      const span=Math.abs(normal.getX(i))>.5?d:w;
      uv.setXY(i,offset+uv.getX(i)*span/56,uv.getY(i)*h/56);
    }
    shape(geometry,material,x,y,z,w,h,d);
    geometry.dispose();
  }
  const roof=basic('#283142'),frames=basic('#1b2431');
  const shops=['#b49d7e','#ad8876','#8fa8a8'].map(tint=>mapped(texture(256,96,c=>{
    c.fillStyle=tint;c.fillRect(0,0,256,96);
    for(let j=0;j<4;j++){
      const y=28+j*17;
      for(let k=0;k<29;k++){
        c.fillStyle=['#765a53','#7b8784','#b6a98f','#5e6369'][Math.floor(random()*4)];
        const h=4+random()*9;c.fillRect(k*9,y-h,4+random()*4,h);
      }
      c.fillStyle='#504f55';c.fillRect(0,y,256,2);
    }
    c.fillStyle='#202c3c70';c.fillRect(0,0,256,96);
    c.fillStyle='#ffe0aa';c.fillRect(0,4,256,2);
    for(let x=0;x<256;x+=32){c.fillStyle='#242d35';c.fillRect(x,0,3,96);}
  })));
  const lamp=basic('#fff0bd'),pole=basic('#58616c');
  const glow=texture(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#ffe9bb');g.addColorStop(.12,'#ffd89a99');g.addColorStop(.38,'#ffbf6938');g.addColorStop(1,'#ffc07800');c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const halo=new T.MeshBasicMaterial({map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  const labels=['극장','HOTEL','약 국','JAZZ','서점','COFFEE'];
  const signs=labels.map((label,i)=>mapped(texture(256,80,c=>{
    c.fillStyle=['#932f48','#175977','#176155'][i%3];c.fillRect(0,0,256,80);
    c.strokeStyle='#ffe6b4';c.strokeRect(4,4,248,72);
    c.fillStyle='#fff1d6';c.font='bold 44px sans-serif';c.textAlign='center';c.fillText(label,128,56);
  })));
  for(const side of [-1,1]){
    block(pavement,side*7.4,.10,-96,2.8,.2,192);
    block(curb,side*6,.11,-96,.15,.22,192);
    block(stripe,side*5.7,.013,-96,.07,.02,192);
    for(let i=0;i<24;i++){
      const z=-4-i*8;
      block(stripe,side*1.75,.012,z,.10,.018,3.5);
      if(i%2===0){
        const height=11+random()*31, width=5+random()*2;
        towerWall(side*(8.7+width/2),height/2,z,width,height,14.8);
        block(roof,side*(8.7+width/2),height+.6,z,width*.64,1.2,8);
        block(shops[(i/2+(side+1))%3],side*8.62,1.8,z,.16,3.2,13.8);
        for(let j=-6;j<=6;j+=3)block(frames,side*8.49,1.8,z+j,.14,3.25,.14);
        const sign=signs[(i/2+(side+1)*2)%signs.length];
        block(sign,side*8.1,3.6,z,1.3,1.1,5.5);
        const tower=26+random()*56;
        towerWall(side*(25+random()*15),tower/2,z-3,8,tower,11);
      }
      if(i===8 && side===1){
        const board=mapped(texture(512,156,c=>{
          c.fillStyle='#174f50';c.fillRect(0,0,512,156);c.strokeStyle='#cfe2cc';c.lineWidth=5;c.strokeRect(7,7,498,142);
          c.fillStyle='#f7f2da';c.font='bold 54px sans-serif';c.fillText('↑  도심 방면',36,81);
          c.font='25px sans-serif';c.fillText('CITY CENTRE',98,125);
        }));
        block(pole,6.4,3.7,z,.2,7.4,.22);block(pole,3.45,7.3,z,6,.18,.22);
        block(board,2.1,6.85,z,4.9,1.55,.16);
      }
      if(i%3===0){
        block(pole,side*6.55,3.25,z,.11,6.5,.11);
        block(pole,side*5.85,6.44,z,1.5,.13,.14);
        block(lamp,side*5.15,6.37,z,.45,.11,.65);
        shape(plane,halo,side*5.15,6.36,z+.06,2.5,2.5,1);
        const reflection=plane.clone().rotateX(-Math.PI/2);
        shape(reflection,halo,side*5.05,.032,z,1.4,1,9);
        reflection.dispose();
      }
    }
  }
  for(const [mat,geos] of batches){
    const merged=T.mergeGeometries(geos);
    root.add(new T.Mesh(merged,mat));
    geos.forEach(g=>g.dispose());
  }
  const sections=[root,root.clone(),root.clone()];
  sections.forEach(s=>scene.add(s));
  return distance=>sections.forEach((s,i)=>s.position.z=distance%192+(1-i)*192);
}
