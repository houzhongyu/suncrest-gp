import * as THREE from '../vendor/three.module.min.js';

export function buildBeaconIsland(scene, x, z, baseY, size) {
  const island = new THREE.Group();
  island.position.set(x,baseY,z);
  island.scale.setScalar(size);
  const white=0xfff6da, red=0xff2335, iron=0x14325a;
  const solid = (g, c, x, y, z) => {
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:c,roughness:0.61}));
    m.position.set(x,y,z);
    m.castShadow=true;
    island.add(m);
    return m;
  };
  const tier=(top,bottom,h,y,c)=>solid(new THREE.CylinderGeometry(top,bottom,h,24),c,0,y,0);
  tier(15,21,6,1,0xb67956);
  tier(14,16,1.5,4,0x66b64e);
  tier(6.3,7.4,3,6,iron);
  for(let i=0;i<5;i++){
    tier(5.5-i*0.47,6-i*0.47,5.8,10.4+i*5.8,i%2 ? red : white);
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2;
      solid(new THREE.BoxGeometry(1.3,2.25,0.32),iron,
        Math.sin(a)*(5.8-i*0.47),10.5+i*5.8,Math.cos(a)*(5.8-i*0.47)).rotation.y=a;
    }
  }
  tier(5.1,3.7,1,37,iron);
  tier(5.1,5.1,0.65,37.8,red);
  tier(3.1,3.1,5.1,40.6,0xffcb24).material.emissive.setHex(0xffac05);
  tier(4.5,4.5,0.7,43.3,iron);
  tier(0.25,4.5,3.3,45.3,red);
  tier(0.14,0.18,5,48,iron);
  for(let i=0;i<14;i++){
    const a=i*Math.PI/7;
    solid(new THREE.CylinderGeometry(0.11,0.12,1.75,6),iron,Math.sin(a)*4.85,38.9,Math.cos(a)*4.85);
    if(i%2) solid(new THREE.CylinderGeometry(0.18,0.18,5,8),iron,Math.sin(a)*3.1,40.6,Math.cos(a)*3.1);
  }
  solid(new THREE.TorusGeometry(4.85,0.13,6,36),iron,0,39.7,0).rotation.x=Math.PI/2;
  solid(new THREE.BoxGeometry(4,2,0.2),red,1.95,49,0);
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10;
    const boulder=solid(new THREE.DodecahedronGeometry(3+i%4),i%2?0xc77a53:0xeea76e,
      Math.sin(a)*17,0.8,Math.cos(a)*17);
    boulder.rotation.set(a,a*2,a);
  }
  scene.add(island);
}

export function markShortcutRamp(scene, sc, ribbon, boost) {
  const hw=sc.halfWidth;
  const paint = new THREE.MeshBasicMaterial({color:0xffbd00,side:THREE.DoubleSide});
  const white = new THREE.MeshBasicMaterial({color:0xfff8b2,side:THREE.DoubleSide});
  const addStrip=(samples,from,to,h,mat)=>scene.add(new THREE.Mesh(ribbon(samples,from,to,h,1,8,false),mat));
  for(const side of [-1,1]){
    addStrip(sc.samples,side*(hw-0.48),side*hw,0.115,paint);
    addStrip(sc.samples,side*(hw-0.62),side*(hw-0.48),0.12,white);
  }
  if(sc.hasRampAt!=null){
    const end=Math.round(sc.hasRampAt*(sc.samples.length-1));
    const ramp=sc.samples.slice(end-4,end+1);
    addStrip(ramp,-hw+0.6,hw-0.6,0.155,boost);
    for(const side of [-1,1]){
      for(let i=0;i<7;i++){
        const s=sc.samples[end-5+i*2];
        const p=new THREE.Mesh(new THREE.BoxGeometry(0.42,2.3,0.48),i%2?white:paint);
        p.position.set(s.x+s.rx*side*hw,s.y+1.1,s.z+s.rz*side*hw);
        scene.add(p);
      }
    }
  }
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#ffcb00';ctx.fillRect(0,0,640,128);
  ctx.fillStyle='#091d46';ctx.fillRect(8,8,624,112);
  ctx.fillStyle='#fff';ctx.font='italic 900 77px Arial';ctx.textAlign='center';
  ctx.fillText(sc.kind==='pier'?'PIER JUMP':'ARCH CUT',320,91);
  ctx.fillStyle='#ffd700';
  for(const x of [62,576]) {
    ctx.beginPath();
    ctx.moveTo(x,20);ctx.lineTo(x+35,74);ctx.lineTo(x+13,74);ctx.lineTo(x+13,106);
    ctx.lineTo(x-13,106);ctx.lineTo(x-13,74);ctx.lineTo(x-35,74);ctx.fill();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  const marker=new THREE.Mesh(new THREE.PlaneGeometry(hw*2+1.5,2.1),new THREE.MeshBasicMaterial({map:texture}));
  const entry=sc.samples[3];
  marker.position.set(entry.x,entry.y+6.7,entry.z);
  marker.rotation.y=Math.atan2(entry.tx,entry.tz)+Math.PI;
  scene.add(marker);
}
