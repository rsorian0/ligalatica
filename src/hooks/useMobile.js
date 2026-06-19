import { useState, useEffect } from "react";

export function useMobile() {
  const [m,setM] = useState(()=>typeof window!=="undefined"&&window.innerWidth<640);
  useEffect(()=>{const f=()=>setM(window.innerWidth<640);window.addEventListener("resize",f);return()=>window.removeEventListener("resize",f);},[]);
  return m;
}
