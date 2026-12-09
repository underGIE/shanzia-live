// Native suffixes identify different players. For each cast member, derive two
// playing poses from their own drawing; pulse the hands/bell, keep the feet planted.
const poses = new Map();
const limbs={
  drums:[[.27,.43,.25,.24,-2,7],[.73,.40,.26,.26,1,-8],[.50,.29,.16,.16,1,2]],
  bass:[[.70,.52,.30,.20,1,-4],[.41,.58,.22,.21,-1,7],[.47,.32,.18,.18,1,2]],
  guitar:[[.73,.52,.27,.22,3,-5],[.39,.55,.22,.22,-2,7],[.44,.29,.19,.15,1,2]],
  keys:[[.37,.48,.18,.18,0,6],[.63,.47,.19,.19,1,-5],[.48,.25,.18,.18,-1,3]],
  horns:[[.76,.45,.25,.23,-1,-7],[.43,.47,.19,.20,0,-3],[.46,.27,.17,.14,-1,2]],
  perc:[[.73,.36,.29,.28,3,-8],[.28,.47,.20,.23,0,6],[.48,.25,.17,.16,-1,2]]
};
function splitPoses(img,role) {
  const canvas=document.createElement('canvas'), w=img.naturalWidth,h=img.naturalHeight;
  canvas.width=w;canvas.height=h;const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0);
  // These native atlas cells include a sliver of the adjacent musician at one edge.
  const secondCell=img.src.endsWith('_1.png');
  if(secondCell&&role!=='horns')c.clearRect(0,0,w,12);
  if(role==='guitar'||role==='bass'||(role==='perc'&&secondCell))c.clearRect(0,0,4,h);
  const original=c.getImageData(0,0,w,h), frames=[original];
  for(const sign of [-.7,1]){
    const next=c.createImageData(w,h);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      let dx=0,dy=0;
      for(const [cx,cy,rx,ry,mx,my] of limbs[role]){
        const xx=(x/w-cx)/rx,yy=(y/h-cy)/ry, influence=Math.max(0,1-xx*xx-yy*yy);
        dx+=mx*influence;dy+=my*influence;
      }
      const sx=Math.round(x-dx*sign),sy=Math.round(y-dy*sign);
      if(sx<0 || sy<0 || sx>=w || sy>=h)continue;
      const from=(sy*w+sx)*4,to=(y*w+x)*4;
      for(let channel=0;channel<4;channel++)next.data[to+channel]=original.data[from+channel];
    }
    frames.push(next);
  }
  return frames;
}
export function bindPerformers(shell){
  for(const el of shell.querySelectorAll('.mu-performer')){
    const img=el.querySelector('img'), canvas=el.querySelector('canvas');
    const load=()=>{
      if(!canvas.isConnected||!img.naturalWidth)return;
      try{
        let frames=poses.get(img.src);
        if(!frames){frames=splitPoses(img,el.dataset.id);poses.set(img.src,frames);}
        canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas._frames=frames;
        showPose(canvas,0);canvas.hidden=false;img.style.visibility='hidden';
      }catch{canvas.hidden=true;}
    };
    if(img.complete)load();else img.addEventListener('load',load,{once:true});
  }
}
export function showPose(canvas,index){
  if(!canvas?._frames || canvas._pose===index)return;
  canvas.getContext('2d').putImageData(canvas._frames[index],0,0);canvas._pose=index;
}
