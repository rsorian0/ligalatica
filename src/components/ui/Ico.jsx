import { LIG_ART, LigIco, ICON_MAP } from './PixelArt.jsx';

export function Ico({k, sz=3, color, strokeWidth=1.5, style={}}){
  if(LIG_ART[k]) return <LigIco k={k} sz={sz*8} style={style}/>;
  const LI=ICON_MAP[k];
  if(!LI) return null;
  return <LI size={sz*8} color={color} strokeWidth={strokeWidth}
    style={{display:'inline-block',verticalAlign:'middle',flexShrink:0,...style}}/>;
}
export function PI(k,sz=3){return <Ico k={k} sz={sz}/>;}
