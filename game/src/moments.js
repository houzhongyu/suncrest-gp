// Deterministic photo mode. The render path and the HUD are shared with normal races.
import { FIXED_DT as dt } from './config.js';
import { evaluateTrackFrame } from './tracks.js';
import { computeAiControl } from './ai.js';
import { stepKartPhysics, triggerBoost } from './physics.js';
import { activateHeldItem, stepItemSystem } from './items.js';

export function driveToCheckeredFlag(sim) {
  const s=sim.state, p=s.playerKart;
  sim.startCountdown();
  for(let tick=0; tick<7200 && !s.karts.every(k=>k.finished); tick++){
    const ctrl=s.mode==='racing'
      ? computeAiControl(p,s.aiDrivers.get(p.id),s.track,s.itemSystem,s.karts,p,dt,s.rng)
      : straight;
    sim.step(ctrl);
  }
}

const straight={throttle:1,brake:0,steer:0,drift:false};

function place(k,f,lat,t,lap,speed) {
  const ground=f.y-Math.sin(f.bank || 0)*lat;
  Object.assign(k, { x:f.x+lat*f.rx, y:ground, groundY:ground, z:f.z+lat*f.rz,
    heading:Math.atan2(f.tx,f.tz), trackT:t, prevTrackT:t, lateral:lat,
    lap, maxCheckpoint:1, totalProgress:lap-1+t, speed, roll:f.bank || 0 });
}

export function captureRaceMoment(name,sim,vfx,hud){
  const s=sim.state, p=s.playerKart;
  if(name==='finish') return driveToCheckeredFlag(sim);
  if(name==='grid'){
    sim.startCountdown();
    while(s.countdown>0.8) sim.step(straight);
    return;
  }
  const [red,mint,yellow,violet,orange]=s.karts;
  s.mode='racing';
  if(name==='action') {
    const apex=0.432;
    const road=(k,meters,lat,speed)=>{
      const t=apex+meters/s.track.totalLength;
      place(k,evaluateTrackFrame(s.track,t),lat,t,2,speed);
    };
    s.simTime=s.raceTime=32.45;
    road(p,0,0.4,78);
    Object.assign(p,{drifting:true, driftDir:1, driftCharge:1.65, driftTier:2,
      driftSlip:-0.51, steerVisual:0.64, heldItem:'SEEKER_BOLT'});
    triggerBoost(p,0.88,23,0x00cdff,'MINI-TURBO');
    road(red,8.2,-4.35,59);
    road(yellow,-0.35,-4.68,70);
    road(mint,-0.37,5.44,68);
    road(violet,-12,2,64);
    road(orange,-17,-3,59);
    for(let i=13;i>=1;i--){
      const t=apex-1.4*i/s.track.totalLength;
      const f=evaluateTrackFrame(s.track,t);
      const lat=0.4-i*0.23;
      vfx.stampSkidPair({x:f.x+lat*f.rx,z:f.z+lat*f.rz,groundY:f.y-lat*Math.sin(f.bank),
        heading:f.heading,driftSlip:p.driftSlip,roll:f.bank});
    }
    s.itemSystem.mines.push({id:s.itemSystem.nextEntityId++,ownerId:orange.id,x:red.x,
      y:red.y+0.55,z:red.z,radius:2.3,armDelay:0,life:12,pulse:0});
    stepItemSystem(s.itemSystem,s.karts,s.track,dt);
    for(let i=0;i<10;i++){
      stepKartPhysics(red,straight,s.track,dt,s.raceTime,true);
      stepItemSystem(s.itemSystem,s.karts,s.track,dt);
    }
    sim.updateRankings();
    return;
  }
  const pier=s.track.shortcuts[0];
  const deck=(k,idx,lat,speed)=>{
    const f=pier.samples[idx];
    place(k,f,lat,pier.entryT+f.s/pier.length*(pier.exitT-pier.entryT),3,speed);
    k.activeShortcutId=pier.id;
    k.surface='shortcut';
  };
  s.simTime=s.raceTime=51.25;
  deck(p,10,0.85,76);
  deck(red,16,2.3,58);
  deck(yellow,14,-3.04,53);
  deck(mint,12,-2.9,56);
  for(const [k,t] of [[orange,0.31],[violet,0.29]]) place(k,evaluateTrackFrame(s.track,t),0,t,3,57);
  sim.updateRankings();
  const before=p.rank;
  p.heldItem='SHOCKWAVE';
  activateHeldItem(s.itemSystem,p,s.karts,s.track);
  // Race from the first planks through the ramp with the same input, boost and hit rules.
  while(p.grounded && s.raceTime<52.5){
    s.simTime=s.raceTime+=dt;
    for(const k of s.karts) stepKartPhysics(k,straight,s.track,dt,s.raceTime,true);
    stepItemSystem(s.itemSystem,s.karts,s.track,dt);
    sim.updateRankings();
  }
  hud.showCallout('SHORTCUT   /   P'+before+' → P'+p.rank,'#ffda1f',1.4);
}
