/**
 * FichaPDF.jsx — Template PDF YZE (Year Zero Engine)
 * Design monocromático para impressão: branco + preto, tipografia Ligalatica.
 */
import { Document, Page, View, Text, Image, StyleSheet, Font, pdf } from '@react-pdf/renderer'

// ─── Fontes TTF locais ────────────────────────────────────────────────────────
Font.register({ family: 'Courier Prime', fonts: [
  { src: '/fonts/courier-prime-400.ttf' },
  { src: '/fonts/courier-prime-700.ttf',        fontWeight: 700 },
  { src: '/fonts/courier-prime-400-italic.ttf', fontStyle: 'italic' },
  { src: '/fonts/courier-prime-700-italic.ttf', fontWeight: 700, fontStyle: 'italic' },
]})
Font.register({ family: 'Silkscreen', fonts: [
  { src: '/fonts/silkscreen-400.ttf' },
  { src: '/fonts/silkscreen-700.ttf', fontWeight: 700 },
]})

// ─── Paleta monocromática ─────────────────────────────────────────────────────
const C = {
  bg:     '#FFFFFF',  // fundo da página
  ink:    '#111111',  // texto principal
  muted:  '#555555',  // labels / secundário
  border: '#999999',  // bordas médias
  rule:   '#CCCCCC',  // linhas divisórias suaves
}

// ─── Estilos ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page:      { backgroundColor: C.bg, fontFamily: 'Courier Prime', color: C.ink, fontSize: 8 },

  // ── Header ──────────────────────────────────────────────────────────────────
  header:    { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10, borderBottom: `0.75px solid ${C.border}` },
  hTopRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  logoText:  { fontSize: 9, fontFamily: 'Silkscreen', fontWeight: 700, color: '#D4A65A', letterSpacing: 3 },
  logo3:     { height: 14, width: 86 },
  hBadge:    { fontSize: 6.5, fontFamily: 'Silkscreen', color: C.muted, border: `0.75px solid ${C.border}`, paddingHorizontal: 5, paddingVertical: 2, letterSpacing: 1 },

  hName:     { fontSize: 20, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink, lineHeight: 1.1, marginBottom: 1 },
  hRole:     { fontSize: 8, fontFamily: 'Silkscreen', color: C.muted, letterSpacing: 0.5, marginBottom: 2 },
  hConcept:  { fontSize: 7.5, fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.muted, marginBottom: 5 },
  hMetaRow:  { flexDirection: 'row', gap: 18 },
  hMetaLbl:  { fontSize: 5.5, fontFamily: 'Silkscreen', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 1 },
  hMetaVal:  { fontSize: 8, fontFamily: 'Courier Prime', color: C.ink },
  hXpVal:    { fontSize: 15, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink, lineHeight: 1 },

  // ── Footer ──────────────────────────────────────────────────────────────────
  footer:    { position: 'absolute', bottom: 0, left: 0, right: 0, borderTop: `0.75px solid ${C.border}`, paddingHorizontal: 20, paddingVertical: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.bg },
  logo1:     { height: 12, width: 15 },
  footText:  { fontSize: 6.5, fontFamily: 'Courier Prime', color: C.muted },

  // ── Body ────────────────────────────────────────────────────────────────────
  body:      { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 20 },
  cols:      { flexDirection: 'row', gap: 12 },
  colL:      { flex: 56 },
  colR:      { flex: 44 },

  // ── Seção: label + linha ────────────────────────────────────────────────────
  secBar:    { borderBottom: `0.75px solid ${C.border}`, marginBottom: 4, paddingBottom: 2, marginTop: 6 },
  secLabel:  { fontSize: 6, fontFamily: 'Silkscreen', color: C.muted, textTransform: 'uppercase', letterSpacing: 1.8 },

  // ── Campos de texto ─────────────────────────────────────────────────────────
  fLabel:    { fontSize: 5.5, fontFamily: 'Silkscreen', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 1 },
  fValue:    { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.ink, lineHeight: 1.35, paddingBottom: 2, borderBottom: `0.5px solid ${C.rule}` },

  // ── Caixa de valor ──────────────────────────────────────────────────────────
  valBox:    { width: 22, height: 18, border: `1.5px solid ${C.ink}`, alignItems: 'center', justifyContent: 'center' },
  valNum:    { fontSize: 11, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink, lineHeight: 1 },

  // ── Atributos ───────────────────────────────────────────────────────────────
  attrRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, borderBottom: `0.5px solid ${C.rule}` },
  attrName:  { fontSize: 8, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink, textTransform: 'uppercase', letterSpacing: 0.5 },

  // ── Estado ──────────────────────────────────────────────────────────────────
  stateBox:  { flex: 1, border: `1px solid ${C.ink}`, padding: 6, alignItems: 'center' },
  stateVal:  { fontSize: 14, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink },
  stateLbl:  { fontSize: 5.5, fontFamily: 'Silkscreen', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 2 },

  // ── Perícias ────────────────────────────────────────────────────────────────
  skillRow:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2.5, borderBottom: `0.5px solid ${C.rule}` },
  skillName: { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.ink, flex: 1 },

  // ── XP checkboxes ───────────────────────────────────────────────────────────
  xpRow:     { flexDirection: 'row', gap: 3, marginTop: 4 },
  xpBox:     { width: 11, height: 11, border: `1.5px solid ${C.ink}` },
  xpFilled:  { backgroundColor: C.ink },

  // ── Mini card ───────────────────────────────────────────────────────────────
  miniCard:  { border: `0.75px solid ${C.rule}`, padding: 5, marginBottom: 4 },
  miniRow:   { flexDirection: 'row', gap: 6 },
  miniItem:  { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.ink, paddingVertical: 2, borderBottom: `0.5px solid ${C.rule}` },
  miniEmpty: { fontSize: 8, fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.muted },
  armHead:   { fontSize: 6, fontFamily: 'Silkscreen', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
})

// ─── Helpers ──────────────────────────────────────────────────────────────────
function SecBar({ label }) {
  return <View style={s.secBar}><Text style={s.secLabel}>{label}</Text></View>
}

function ValBox({ value }) {
  return (
    <View style={s.valBox}>
      {value > 0 && <Text style={s.valNum}>{value}</Text>}
    </View>
  )
}

function FieldText({ label, value }) {
  if (!value) return null
  return (
    <View style={{ marginBottom: 4 }}>
      {label && <Text style={s.fLabel}>{label}</Text>}
      <Text style={s.fValue}>{value}</Text>
    </View>
  )
}

/** Pips de nível — círculos pretos via View */
function Pips({ lvl = 0, max = 3 }) {
  return (
    <View style={{ flexDirection: 'row', gap: 3, alignItems: 'center' }}>
      {Array.from({ length: max }).map((_, i) => (
        <View key={i} style={{
          width: 7, height: 7, borderRadius: 4,
          backgroundColor: i < lvl ? C.ink : 'transparent',
          border: `1.5px solid ${C.ink}`,
        }} />
      ))}
    </View>
  )
}

// ─── Converter SVG → PNG via Canvas ──────────────────────────────────────────
async function svgToPng(filename, W, H) {
  try {
    const res = await fetch(`/${filename}`)
    if (!res.ok) return null
    const svg = await res.text()
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas')
      canvas.width = W; canvas.height = H
      const ctx = canvas.getContext('2d')
      const img = new window.Image()
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      img.onload = () => { ctx.drawImage(img, 0, 0, W, H); URL.revokeObjectURL(url); resolve(canvas.toDataURL('image/png')) }
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null) }
      img.src = url
    })
  } catch { return null }
}

async function getLogos() {
  const [logo3, logo1] = await Promise.all([
    svgToPng('logo3.svg', 480, 80),
    svgToPng('logo1.svg', 90, 71),
  ])
  return { logo3, logo1 }
}

// ─── Documento YZE ────────────────────────────────────────────────────────────
function FichaYZEDoc({ char, logo3, logo1 }) {
  const skills  = char.skills  || []
  const gear    = char.gear    || []
  const talents = char.talents || []
  const xp      = char.xp     ?? 0

  const attrs = char.attrs
    ? char.attrs
    : char.attributes
      ? Object.fromEntries(char.attributes.map(a => [a.k, a.cur ?? 0]))
      : {}
  const attrKeys = Object.keys(attrs)

  const today = new Date().toLocaleDateString('pt-BR')

  return (
    <Document title={`Ficha — ${char.char}`} author="Ligalatica">
      <Page size="A4" style={s.page}>

        {/* ── Header ─────────────────────────────────────────────── */}
        <View style={s.header}>
          <View style={s.hTopRow}>
            {logo3 ? <Image src={logo3} style={s.logo3} /> : <Text style={s.logoText}>✦ LIGALATICA</Text>}
            <Text style={s.hBadge}>{char.sistema?.toUpperCase() || 'YZE'}</Text>
          </View>
          <Text style={s.hName}>{char.char || '—'}</Text>
          {char.role    && <Text style={s.hRole}>{char.role}</Text>}
          {char.concept && <Text style={s.hConcept}>{char.concept}</Text>}
          <View style={s.hMetaRow}>
            {char.name && (
              <View>
                <Text style={s.hMetaLbl}>Jogador</Text>
                <Text style={s.hMetaVal}>{char.name}</Text>
              </View>
            )}
            {char.camp && (
              <View>
                <Text style={s.hMetaLbl}>Campanha</Text>
                <Text style={s.hMetaVal}>{char.camp}</Text>
              </View>
            )}
            <View>
              <Text style={s.hMetaLbl}>XP</Text>
              <Text style={s.hXpVal}>{xp}</Text>
            </View>
          </View>
        </View>

        {/* ── Body: 2 colunas ─────────────────────────────────────── */}
        <View style={[s.body, s.cols]}>

          {/* ════ COLUNA ESQUERDA ════ */}
          <View style={s.colL}>

            <FieldText label="Aparência"      value={char.aparencia} />
            <FieldText label="Orgulho"         value={char.pride} />
            <FieldText label="Fraqueza"        value={char.weakness} />
            <FieldText label="Grande Sonho"    value={char.dream} />
            <FieldText label="Segredo Sombrio" value={char.darkSecret} />
            <FieldText label="Parceiro"        value={char.buddy} />
            <FieldText label="Biografia"       value={char.bio} />

            {/* Talentos */}
            {talents.length > 0 && (
              <>
                <SecBar label="Talentos & Especialidades" />
                <View style={s.miniCard}>
                  {talents.map((t, i) => (
                    <View key={i} style={{ marginBottom: i < talents.length - 1 ? 4 : 0 }}>
                      <Text style={{ fontSize: 7.5, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink }}>{t.n}</Text>
                      {t.desc && <Text style={{ fontSize: 7, fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.muted, lineHeight: 1.35 }}>{t.desc}</Text>}
                      {i < talents.length - 1 && <View style={{ borderBottom: `0.5px solid ${C.rule}`, marginTop: 3 }} />}
                    </View>
                  ))}
                </View>
              </>
            )}

            {/* Equipamento */}
            {gear.length > 0 && (
              <>
                <SecBar label="Equipamento" />
                <View style={s.miniCard}>
                  {gear.map((g, i) => (
                    <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2, borderBottom: `0.5px solid ${C.rule}` }}>
                      <Text style={s.miniItem}>{g.n}</Text>
                      <Text style={{ fontSize: 7, fontFamily: 'Courier Prime', color: C.muted }}>
                        {[g.bonus ? `Bônus ${g.bonus}` : '', g.w ? `Peso ${g.w}` : ''].filter(Boolean).join('  ')}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            )}

            {/* Armadura */}
            {char.armor?.name && (
              <>
                <SecBar label="Armadura" />
                <View style={[s.miniCard, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.armHead}>Nome</Text>
                    <Text style={{ fontSize: 8, fontFamily: 'Courier Prime', color: C.ink, marginTop: 2 }}>{char.armor.name}</Text>
                  </View>
                  {char.armor.rating > 0 && (
                    <View style={{ width: 44 }}>
                      <Text style={s.armHead}>RA</Text>
                      <Text style={{ fontSize: 11, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink }}>{char.armor.rating}</Text>
                    </View>
                  )}
                  <View style={{ width: 50 }}>
                    <Text style={s.armHead}>Degradação</Text>
                    <Text style={{ fontSize: 8, fontFamily: 'Courier Prime', color: C.ink }}>{char.armor.degraded ?? 0}/3</Text>
                  </View>
                </View>
              </>
            )}

          </View>

          {/* ════ COLUNA DIREITA ════ */}
          <View style={s.colR}>

            {/* Atributos */}
            <SecBar label="Atributos" />
            <View style={[s.miniCard, { marginBottom: 4 }]}>
              {attrKeys.map((a, i) => (
                <View key={a} style={[s.attrRow, i === attrKeys.length - 1 && { borderBottom: 'none' }]}>
                  <Text style={s.attrName}>{a}</Text>
                  <ValBox value={attrs[a] || 0} />
                </View>
              ))}
            </View>

            {/* Estado */}
            <SecBar label="Estado" />
            <View style={[s.miniRow, { marginBottom: 4 }]}>
              <View style={s.stateBox}>
                <Text style={s.stateVal}>{char.broken ? 'SIM' : 'NÃO'}</Text>
                <Text style={s.stateLbl}>Quebrado</Text>
              </View>
              <View style={[s.stateBox, { marginLeft: 6 }]}>
                <Text style={s.stateVal}>{char.willpower ?? 0}</Text>
                <Text style={s.stateLbl}>Força de Vontade</Text>
              </View>
            </View>

            {/* Perícias */}
            <SecBar label="Perícias" />
            <View style={[s.miniCard, { marginBottom: 4 }]}>
              {skills.filter(sk => sk.n?.trim()).length > 0
                ? skills.filter(sk => sk.n?.trim()).map((sk, i) => (
                  <View key={i} style={s.skillRow}>
                    <Text style={s.skillName}>{sk.n}</Text>
                    <Pips lvl={sk.lvl} max={3} />
                  </View>
                ))
                : <Text style={s.miniEmpty}>Nenhuma perícia registrada.</Text>
              }
            </View>

            {/* Experiência */}
            <SecBar label="Experiência" />
            <View style={[s.miniCard, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
              <Text style={{ fontSize: 7, fontFamily: 'Courier Prime', color: C.muted }}>XP gasto: {char.xpSpent || 0}</Text>
              <View style={s.xpRow}>
                {Array.from({ length: 10 }).map((_, i) => (
                  <View key={i} style={[s.xpBox, i < (xp % 10) && s.xpFilled]} />
                ))}
              </View>
            </View>

          </View>

        </View>

        {/* ── Footer ──────────────────────────────────────────────── */}
        <View style={s.footer} fixed>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {logo1 && <Image src={logo1} style={s.logo1} />}
            <Text style={s.footText}>ligalatica.com.br</Text>
          </View>
          <Text style={s.footText}>{char.char} · {today}</Text>
        </View>

      </Page>
    </Document>
  )
}

// ─── Export ───────────────────────────────────────────────────────────────────
export async function exportarFichaYZE(char) {
  const { logo3, logo1 } = await getLogos()
  const blob = await pdf(<FichaYZEDoc char={char} logo3={logo3} logo1={logo1} />).toBlob()
  const url  = URL.createObjectURL(blob)
  const name = `ficha-${(char.char || 'personagem').toLowerCase().replace(/\s+/g, '-')}.pdf`

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream
  if (isIOS) { window.open(url, '_blank'); setTimeout(() => URL.revokeObjectURL(url), 5000); return }

  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
