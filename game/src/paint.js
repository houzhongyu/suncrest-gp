import * as THREE from '../vendor/three.module.min.js';

export function paintDriverAndBody(body, racer, paint, trim, carbon, metal) {
  const part = (parent, geometry, material, x,y,z) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x,y,z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const stripe = new THREE.MeshBasicMaterial({color:0xffca16});
  const ice = new THREE.MeshBasicMaterial({color:0xe3ffff});
  const panel = (x,y,z,w,h,d,m) => part(body,new THREE.BoxGeometry(w,h,d),m,x,y,z);
  const fairing = (x,y,z,front,back,h,length,material) => {
    const outline = new THREE.Shape();
    outline.moveTo(-back/2,-length/2);
    outline.lineTo(back/2,-length/2);
    outline.lineTo(front/2,length/2);
    outline.lineTo(-front/2,length/2);
    outline.closePath();
    const g = new THREE.ExtrudeGeometry(outline, {depth:h, bevelSize:0.07, bevelThickness:0.07, bevelSegments:2});
    g.translate(0,0,-h/2);
    g.rotateX(Math.PI/2);
    return part(body,g,material,x,y,z);
  };
  fairing(0,0.38,0,1.65,1.53,0.19,3.1,carbon);
  fairing(0,0.72,0,1.24,1.72,0.47,2.42,paint);
  fairing(0,0.72,1.16,0.92,1.34,0.36,1.44,paint).rotation.x=0.23;
  fairing(0,0.40,1.85,2.24,1.7,0.16,0.42,paint);
  panel(0,0.265,1.93,2.45,0.1,0.46,carbon);
  panel(0,1.04,1.16,0.3,0.035,1.4,trim).rotation.x=0.23;
  fairing(0,1.31,-1.41,2.28,2.46,0.14,0.52,paint).rotation.x=0.18;
  panel(0,1.39,-1.737,2.28,0.07,0.05,trim);
  panel(0,0.49,-1.55,1.77,0.18,0.27,carbon);
  for(const side of [-1,1]) {
    fairing(side*0.94,0.68,-0.06,0.46,0.60,0.33,1.48,paint);
    panel(side*1.22,0.68,-0.04,0.045,0.12,1.26,trim).rotation.y=-side*0.05;
    panel(side*0.56,1.04,-1.35,0.15,0.64,0.3,carbon);
    panel(side*1.22,1.37,-1.4,0.10,0.41,0.83,paint).rotation.x=0.15;
    panel(side*1.22,1.58,-1.4,0.11,0.06,0.83,stripe).rotation.x=0.15;
    panel(side*0.84,0.52,2.06,0.49,0.09,0.07,ice);
    panel(side*0.85,0.98,-1.48,0.48,0.12,0.16,new THREE.MeshBasicMaterial({color:0xff2035}));
    for (let i=0;i<3;i++) {
      panel(side*(0.72+i*0.135),1.48,-1.44,0.072,0.025,0.49,trim).rotation.set(0.18,side*0.2,0);
      panel(side*(0.19+i*0.16),0.38,-1.65,0.055,0.24,0.42,metal);
    }
  }
  const pilot=new THREE.Group();
  pilot.position.set(0,0.93,-0.14);
  body.add(pilot);
  const visor = new THREE.MeshStandardMaterial({color:0x09204c,roughness:0.14,metalness:0.2});
  const helmet = new THREE.MeshStandardMaterial({color:racer.helmetHex,emissive:racer.helmetHex,emissiveIntensity:0.29,roughness:0.21});
  const ball=(r,m,x,y,z)=>part(pilot,new THREE.SphereGeometry(r,24,16),m,x,y,z);
  ball(0.46,paint,0,0.28,0).scale.set(1.1,1.13,0.8);
  ball(0.606,helmet,0,1.01,0.06).scale.set(1,0.96,1.04);
  ball(0.547,visor,0,1.01,0.235).scale.set(1.056,0.57,0.91);
  ball(0.41,ice,0.06,1.135,0.52).scale.set(0.82,0.09,0.46);
  const belt = part(pilot,new THREE.CylinderGeometry(0.578,0.527,0.095,32),trim,0,0.76,0.06);
  belt.scale.z=1.063;
  part(pilot,new THREE.TorusGeometry(0.29,0.047,7,20),carbon,0,0.43,0.71).rotation.x=-0.4;
  for(const side of [-1,1]){
    ball(0.20,trim,side*0.46,0.31,0.28).scale.set(1,1,1.84);
    ball(0.15,carbon,side*0.32,0.39,0.63);
    ball(0.178,metal,side*0.59,1.02,0.10).scale.x=0.3;
    const cuff=ball(0.188,paint,side*0.427,0.34,0.45);
    cuff.scale.z=0.8;
    const strip=part(pilot,new THREE.TorusGeometry(0.594,0.049,8,40,Math.PI*0.81),side<0?trim:stripe,side*0.105,1.01,0.06);
    strip.rotation.y=Math.PI/2;
    strip.scale.x=1.04;
  }
  return pilot;
}

// Batch static opaque paintwork while preserving moving wheels, lights and drivers.
export function batchPaint(group, directOnly=false) {
  group.updateWorldMatrix(true,true);
  const inverse=group.matrixWorld.clone().invert();
  const buckets=new Map();
  const collect = m => {
    const mat=m.material;
    if (!m.isMesh || m.isInstancedMesh || !mat?.isMeshStandardMaterial ||
        mat.map || mat.transparent || mat.emissive.getHex() || !m.geometry.index) return;
    const key=[mat.side,Math.round(mat.roughness*3),m.castShadow,m.receiveShadow].join('/');
    if (!buckets.has(key)) buckets.set(key,[]);
    buckets.get(key).push(m);
  };
  if(directOnly) group.children.forEach(collect);
  else group.traverse(collect);
  for(const parts of buckets.values()){
    if(parts.length<2) continue;
    const a=parts[0], pos=[], norm=[], col=[], index=[];
    for(const m of parts){
      const geo=m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,m.matrixWorld));
      const offset=pos.length/3;
      for(const v of geo.index.array) index.push(v+offset);
      pos.push(...geo.attributes.position.array);
      norm.push(...geo.attributes.normal.array);
      const c=m.material.color;
      for(let i=0;i<geo.attributes.position.count;i++) col.push(c.r,c.g,c.b);
      m.removeFromParent();
      geo.dispose();
    }
    const g=new THREE.BufferGeometry();
    for(const [name,values] of [['position',pos],['normal',norm],['color',col]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(values,3));
    g.setIndex(index);
    const mat=a.material.clone();
    mat.vertexColors=true;
    mat.color.setHex(0xffffff);
    const out=new THREE.Mesh(g,mat);
    out.castShadow=a.castShadow;
    out.receiveShadow=a.receiveShadow;
    group.add(out);
  }
}
