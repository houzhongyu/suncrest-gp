import * as THREE from '../vendor/three.module.min.js';

export function createPositionPip(racer) {
  const c=document.createElement('canvas');
  c.width=160; c.height=120;
  const ctx=c.getContext('2d');
  const texture=new THREE.CanvasTexture(c);
  texture.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthWrite:false}));
  sprite.scale.set(1.37,1.03,1);
  sprite.position.y=3.16;
  let last='';
  function set(rank,alert) {
    const key=alert?'!':String(rank);
    if(last===key) return;
    last=key;
    ctx.clearRect(0,0,160,120);
    ctx.beginPath();
    ctx.moveTo(22,8); ctx.lineTo(144,8); ctx.lineTo(133,83); ctx.lineTo(96,83);
    ctx.lineTo(80,108); ctx.lineTo(64,83); ctx.lineTo(12,83); ctx.closePath();
    ctx.lineWidth=10; ctx.strokeStyle='#071635'; ctx.stroke();
    ctx.fillStyle=alert?'#ff144b':'#0b1741'; ctx.fill();
    ctx.lineWidth=6; ctx.strokeStyle=alert?'#ffeb4a':racer.cssColor; ctx.stroke();
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='italic 900 70px Arial';
    ctx.fillText(key,79,71);
    texture.needsUpdate=true;
  }
  return {sprite,set};
}

export function createStunOrbit(){
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const ctx=c.getContext('2d');
  ctx.lineJoin='round';
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5-Math.PI/2, r=i%2?27:57;
    ctx.lineTo(64+r*Math.cos(a),64+r*Math.sin(a));
  }
  ctx.closePath();
  ctx.lineWidth=11; ctx.strokeStyle='#9a3700';ctx.stroke();
  ctx.fillStyle='#ffeb07';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle='white';ctx.stroke();
  const tex=new THREE.CanvasTexture(c);
  tex.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.SpriteMaterial({map:tex,depthWrite:false});
  const orbit=new THREE.Group();
  orbit.position.y=2.87;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.68,0.07,6,36),new THREE.MeshBasicMaterial({color:0xffdd16}));
  ring.rotation.x=Math.PI/2;
  orbit.add(ring);
  for(let i=0;i<5;i++){
    const a=i*Math.PI*0.4;
    const star=new THREE.Sprite(mat);
    star.position.set(1.68*Math.cos(a),Math.sin(a*2)*0.19,1.68*Math.sin(a));
    star.scale.setScalar(1.05);
    orbit.add(star);
  }
  return orbit;
}

export function createPulseRings(scene) {
  const pool=[];
  return waves=>{
    while(pool.length<waves.length) {
      const pair=new THREE.Group();
      for(const color of [0xff1457,0xfff687]) {
        const ring=new THREE.Mesh(new THREE.TorusGeometry(1,color===0xff1457?0.038:0.012,8,80),
          new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false}));
        ring.rotation.x=Math.PI/2;
        pair.add(ring);
      }
      scene.add(pair);
      pool.push(pair);
    }
    pool.forEach((pair,i)=>{
      const wave=waves[i];
      pair.visible=!!wave;
      if (!wave) return;
      pair.position.set(wave.x,wave.y,wave.z);
      for (let j=0;j<2;j++){
        const r=wave.radius || (2.1+Math.sin(wave.age*37)*0.5);
        pair.children[j].scale.setScalar((1-j*0.075)*r);
        pair.children[j].material.opacity=Math.min(1,(23-r)/4);
      }
    });
  };
}
