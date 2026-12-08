// Audio stays in this room's memory. Drop the tracks at stop, on navigation,
// when hidden, or if a permission reply arrives after leaving the room.
export function createBooth(update) {
  let recording=null, stream=null, timeout=null, generation=0, disposed=false;
  let state='idle', blob=null, clipURL=null, included=false;
  const player=document.createElement('audio');
  player.controls=true;player.preload='metadata';player.setAttribute('aria-label','האזנה לטייק הקולי');
  const available=!!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  function freeTracks(media){media?.getTracks().forEach(t=>t.stop());}
  function clearClip(){
    player.pause();player.removeAttribute('src');player.load();
    if(clipURL)URL.revokeObjectURL(clipURL);
    blob=null;clipURL=null;included=false;
  }
  function stop(){
    if(state==='pending'){
      ++generation;state='idle';update('בקשת ההקלטה בוטלה.');return;
    }
    if(!recording)return;
    if(timeout)clearTimeout(timeout);timeout=null;
    if(recording.state!=='inactive'){state='saving';recording.stop();}
    freeTracks(stream);stream=null;
  }
  async function start(){
    if(!available || disposed || state!=='idle')return;
    const token=++generation;state='pending';update('ממתינים לאישור גישה למיקרופון.');
    let media=null;
    try {
      media=await navigator.mediaDevices.getUserMedia({audio:true});
      if(disposed || token!==generation || document.hidden){freeTracks(media);if(!disposed&&token===generation){state='idle';update('ההקלטה בוטלה.');}return;}
      const types=['audio/mp4','audio/webm;codecs=opus','audio/webm'];
      const mime=types.find(t=>MediaRecorder.isTypeSupported?.(t));
      const rec=mime?new MediaRecorder(media,{mimeType:mime}):new MediaRecorder(media);
      const chunks=[];stream=media;recording=rec;
      rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
      rec.onerror=()=>{freeTracks(media);if(recording===rec && rec.state!=='inactive')stop();};
      rec.onstop=()=>{
        freeTracks(media);if(timeout)clearTimeout(timeout);timeout=null;
        if(disposed||token!==generation)return;
        state='idle';recording=null;stream=null;
        if(chunks.length){
          clearClip();blob=new Blob(chunks,{type:rec.mimeType||chunks[0].type});clipURL=URL.createObjectURL(blob);player.src=clipURL;
          update('הטייק מוכן להאזנה. אפשר להוריד אותו או לשלב ביצוא המיקס.');
        }else update('לא נשמר שמע. אפשר לנסות שוב.');
      };
      rec.start(250);state='recording';timeout=setTimeout(stop,15000);
      update('מקליט מהמיקרופון. ההקלטה נעצרת אחרי 15 שניות או בלחיצה על עצירה.');
    }catch{
      freeTracks(media);
      if(!disposed && token===generation){state='idle';recording=null;stream=null;update('לא התקבלה גישה למיקרופון. אפשר להמשיך להפיק מוזיקה בלעדיו.');}
    }
  }
  function discard(){if(state!=='idle')return;clearClip();update('הטייק נמחק מהחדר.');}
  function dispose(){
    disposed=true;++generation;if(timeout)clearTimeout(timeout);timeout=null;
    if(recording?.state==='recording')recording.stop();freeTracks(stream);stream=null;clearClip();
  }
  return {start,stop,discard,dispose,player,available,get state(){return state;},get url(){return clipURL;},
    get ext(){return blob?.type.includes('mp4')?'m4a':'webm';},get included(){return included;},
    get exportBlob(){return included?blob:null;},
    toggle(){if(blob){included=!included;update(included?'הטייק ישולב מתחילת המיקס ביצוא הבא.':'יצוא המיקס יכלול את כלי הנגינה בלבד.');}}};
}
