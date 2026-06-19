export function Logo({size, variant=1, width, height, style={}}) {
  const src = `/logo${variant}.svg`;
  const w = width ?? (variant===1 ? size : undefined);
  const h = height ?? size;
  return <img src={src} width={w} height={h} style={{display:"block",...style}} alt="Ligalatica"/>;
}
