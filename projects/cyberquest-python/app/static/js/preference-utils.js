export function formatRemaining(seconds){
  if(seconds===null)return 'Шектеусіз';
  const total=Math.max(0,Math.ceil(seconds));
  return String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0');
}
export function kazakhVoices(voices){return voices.filter(v=>/^kk(?:-|_|$)/i.test(v.lang));}
