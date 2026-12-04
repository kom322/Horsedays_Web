/* HorseDays: stable pack coverage. Presentation only; never changes race time or order. */
(function(root,factory){
  const common=typeof module==='object'&&module.exports;
  const api=factory(common?require('./race3d-math.js'):root.HorseDaysSolid,
    common?require('./broadcast-camera.js'):root.HorseDaysBroadcast);
  if(common)module.exports=api;else root.HorseDaysBroadcast=api;
})(typeof globalThis==='undefined'?this:globalThis,function(D,legacy){
  'use strict';
  const mean=rows=>rows.reduce((s,r)=>s+r.ran,0)/rows.length;
  const meters=(a,b)=>Math.abs(a.ran-b.ran)*D.L/2000;
  const center=rows=>[rows.reduce((s,r)=>s+r.x,0)/rows.length,1.35,rows.reduce((s,r)=>s+r.z,0)/rows.length];
  class Director {
    constructor(){this.manual=new legacy.Director();this.reset();}
    reset(){this.manual.reset();this.lastTime=-1;this.eye=null;this.target=null;this.fov=.55;this.ids=[];this.nextGroup=0;this.phase='';this.serial=0;this.finishLocked=false;this.finalStation=false;this.lastMode='';}
    view(time,rows,mode='auto',focus=0,aspect=1.65,goalCountdown=null,commentaryNumber=0,info=null){
      if(mode!=='auto'||focus){this.lastMode='manual';return this.manual.view(time,rows,mode,focus,aspect,goalCountdown,commentaryNumber);}
      if(!rows.length)return {eye:[0,10,30],target:[0,1,0],fov:.6,label:'中継',shot:0,cut:true,subjects:[],phase:'opening',introNumber:0};
      const seek=this.lastTime<0||time<this.lastTime-.1||time-this.lastTime>2||this.lastMode==='manual';
      if(seek){this.ids=[];this.eye=null;this.target=null;this.nextGroup=time;this.finishLocked=false;this.finalStation=false;}
      const dt=seek?0:D.clamp(time-this.lastTime,0,.2),leader=rows[0];
      const live=rows.filter(r=>!r.fallen),active=live.length?live:rows;
      const straight=Number.isFinite(info?.straight)?info.straight:.80;
      const corner=Number.isFinite(info?.corner)?info.corner:.66;
      if(leader.finished||(goalCountdown!==null&&goalCountdown>=0&&goalCountdown<=1.2)||(goalCountdown===null&&leader.progress>=.992))this.finishLocked=true;
      const phase=this.finishLocked?'finish':leader.progress>=straight?'straight':leader.progress>=corner?'turn':time<10?'opening':'field';
      // The rendered oval compresses each race into one lap. Wait until its
      // visible final straight before using the finish-side station, so a
      // short-distance race cannot aim this camera through the infield.
      const wasFinalStation=this.finalStation;
      if(phase==='finish'||(phase==='straight'&&(2000-leader.ran)*D.L/2000<D.S/2-5))this.finalStation=true;
      const changed=phase!==this.phase;
      let cut=false;
      if(phase==='finish'){
        // Continue watching the line until the final runner crosses. Passed
        // runners must not pull the camera away from those still finishing.
        const approaching=active.filter(r=>!r.finished&&r.progress>=.94);
        this.ids=(approaching.length?approaching:active.filter(r=>!r.finished).slice(0,3)).map(r=>r.number);
      }else if(phase==='straight'||phase==='turn'){
        const contenders=active.filter(r=>meters(leader,r)<(phase==='straight'?20:30));
        // Include an oncoming closer within a readable frame, not every distant
        // runner mentioned by commentary. This naturally reveals late attacks.
        this.ids=(contenders.length?contenders:[leader]).slice(0,5).map(r=>r.number);
      }else if(changed||time>=this.nextGroup||!this.ids.length){
        const cycle=Math.floor(Math.max(0,time-10)/10)%3;
        const anchor=phase==='opening'?active[0]:active[Math.min(active.length-1,Math.floor(cycle*(active.length-1)/2))];
        this.ids=active.filter(r=>meters(anchor,r)<20).sort((a,b)=>meters(anchor,a)-meters(anchor,b)).slice(0,5).map(r=>r.number);
        if(!this.ids.length)this.ids=[anchor.number];
        this.nextGroup=time+10;cut=!!this.eye;this.serial++;
      }
      let pack=this.ids.map(n=>active.find(r=>r.number===n)).filter(Boolean);
      if(!pack.length)pack=[leader];
      // Narration can bring a nearby runner into the frame, but never drag the
      // camera across a distant gap or change the station on every sentence.
      const named=active.find(r=>r.number===commentaryNumber);
      if(named&&phase!=='finish'&&!pack.includes(named)&&pack.some(r=>meters(r,named)<6)&&meters(pack[0],named)<24)pack=pack.concat(named);
      let target=center(pack),eye;
      const spread=Math.max(...pack.map(r=>r.ran))-Math.min(...pack.map(r=>r.ran));
      const width=D.trackWidthMeters||30;
      if(phase==='finish'){
        const line=D.course(D.S/2),station=D.course(D.S/2,width/2+40);
        eye=[station.x,13,station.z];
        // Fixed side-on goal camera. Small pan to approaching noses; the line
        // remains in shot, and no time scaling or replay is introduced.
        const approach=pack.filter(r=>!r.finished&&meters(r,{ran:2000})<35).slice(0,3);
        pack=approach;
        target=approach.length?center(approach):[line.x,1.35,line.z];
        if(leader.finished||meters(leader,{ran:2000})<6){
          target[0]=D.mix(target[0],line.x,.35);target[2]=D.mix(target[2],line.z,.35);
          pack=pack.concat({x:line.x,z:line.z,ran:2000,number:0});
        }
      }else if(phase==='straight'&&this.finalStation){
        // One broadcast station follows the final straight all the way through
        // the finish. Telephoto framing, rather than a new moving camera, keeps
        // the contenders large while preserving the visible direction of travel.
        const station=D.course(D.S/2,width/2+40);
        eye=[station.x,13,station.z];
      }else{
        const along=mean(pack)/2000*D.L+D.S/2;
        const offset=width/2+22+Math.min(25,spread*D.L/2000*.25);
        const station=D.course(along+(phase==='opening'?16:phase==='turn'?10:0),offset);
        eye=[station.x,phase==='turn'?14:phase==='opening'?10:9,station.z];
      }
      // Use deliberate broadcast cuts between field groups instead of flying
      // through the scene. Within a shot, position and lens ease continuously.
      if(changed&&!(phase==='finish'&&this.phase==='straight')){cut=!!this.eye;this.serial++;}
      if(this.finalStation&&!wasFinalStation&&!changed){cut=!!this.eye;this.serial++;}
      const snap=seek||cut||!this.eye;
      const pan=1-Math.exp(-dt*7);
      this.eye=snap?eye:this.eye.map((v,i)=>D.mix(v,eye[i],pan));
      this.target=snap?target:this.target.map((v,i)=>D.mix(v,target[i],pan));
      const safe=legacy.requiredFov(this.eye,this.target,pack,Math.max(.35,aspect));
      const needed=D.clamp(safe*1.10,phase==='straight'?.035:.22,1.5);
      // Widen fast enough to retain challengers, tighten gently after a pass.
      this.fov=snap?needed:D.mix(this.fov,needed,1-Math.exp(-dt*(needed>this.fov?8:1.4)));
      this.fov=Math.max(this.fov,Math.min(1.5,safe));
      this.lastTime=time;this.lastMode='auto';this.phase=phase;
      return {eye:this.eye.slice(),target:this.target.slice(),fov:this.fov,label:phase==='finish'?'ゴール':phase==='straight'?'直線の攻防':'馬群を追う',shot:this.serial,cut,subjects:pack.filter(r=>r.number).map(r=>r.number),phase,introNumber:0};
    }
  }
  return {...legacy,Director};
});
