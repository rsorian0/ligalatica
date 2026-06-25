/**
 * FichaPDF.jsx — Template PDF YZE (Year Zero Engine)
 * Layout 2 colunas inspirado na ficha oficial, com identidade Ligalatica.
 */
import { Document, Page, View, Text, Image, StyleSheet, pdf } from '@react-pdf/renderer'

// ─── Paleta ───────────────────────────────────────────────────────────────────
const C = {
  dark:    '#1C1810',
  brown:   '#1C1005',   // barras de seção YZE — marrom quente
  bg:      '#F5EFE4',
  white:   '#FFFFFF',
  border:  '#B8A080',
  borderLt:'#D4C4A0',
  gold:    '#E8D5A3',
  amber:   '#C9A84C',   // acento YZE
  teal:    '#1B4B4B',   // pip/check fill
  text:    '#1A1208',
  muted:   '#6B5440',
  light:   '#9A8A6A',
  red:     '#8B1A1A',
  green:   '#2C4A2E',
}

// ─── Estilos ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page:       { backgroundColor: C.bg, fontFamily: 'Helvetica', color: C.text, fontSize: 8 },

  // Header / Footer
  header:     { backgroundColor: C.dark, paddingHorizontal: 20, paddingVertical: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo3:      { height: 16, width: 96 },
  logoText:   { fontSize: 10, fontFamily: 'Helvetica-Bold', color: C.gold, letterSpacing: 2 },
  hBadge:     { color: C.amber, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2, fontSize: 7, fontFamily: 'Helvetica-Bold', border: `1px solid ${C.amber}60` },
  // Hero — faixa clara abaixo do header escuro
  hero:       { backgroundColor: C.bg, paddingHorizontal: 20, paddingVertical: 10, borderBottom: `1.5px solid ${C.border}` },
  hName:      { fontSize: 20, fontFamily: 'Helvetica-Bold', color: C.text, lineHeight: 1.1, marginBottom: 1 },
  hRole:      { fontSize: 9, fontFamily: 'Helvetica-Bold', color: C.amber, marginBottom: 2 },
  hConcept:   { fontSize: 8, fontFamily: 'Helvetica-Oblique', color: C.muted, marginBottom: 6 },
  hMetaRow:   { flexDirection: 'row', gap: 20 },
  hMetaCol:   { flexDirection: 'column' },
  hMetaLabel: { fontSize: 6, fontFamily: 'Helvetica-Bold', color: C.light, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 1 },
  hMetaValue: { fontSize: 8, color: C.text },
  hXpValue:   { fontSize: 14, fontFamily: 'Helvetica-Bold', color: C.amber, lineHeight: 1 },
  footer:     { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: C.dark, paddingHorizontal: 20, paddingVertical: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo1:      { height: 12, width: 15 },
  footText:   { fontSize: 6.5, color: '#9A8A6A' },

  // Body
  body:       { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
  cols:       { flexDirection: 'row', gap: 10 },
  colL:       { flex: 56 },
  colR:       { flex: 44 },

  // Barra de seção
  secBar:     { backgroundColor: C.brown, paddingHorizontal: 7, paddingVertical: 3, marginBottom: 5 },
  secLabel:   { fontSize: 7, fontFamily: 'Helvetica-Bold', color: C.gold, textTransform: 'uppercase', letterSpacing: 1.4 },

  // Caixa de valor
  valBox:     { width: 22, height: 18, border: `1.5px solid ${C.border}`, borderRadius: 2, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  valNum:     { fontSize: 11, fontFamily: 'Helvetica-Bold', color: C.text, lineHeight: 1 },

  // Campos de texto
  fLabel:     { fontSize: 6, fontFamily: 'Helvetica-Bold', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 2 },
  fValue:     { fontSize: 8, color: C.text, lineHeight: 1.4, paddingBottom: 2, borderBottom: `0.75px solid ${C.border}` },
  fLine:      { height: 14, borderBottom: `0.75px solid ${C.border}`, marginBottom: 4 },

  // Info block
  infoBlock:  { border: `1px solid ${C.border}`, borderRadius: 3, backgroundColor: C.white, padding: 7, marginBottom: 6 },
  infoRow:    { flexDirection: 'row', gap: 8, marginTop: 6 },
  infoHalf:   { flex: 1 },

  // Atributos
  attrRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, borderBottom: `0.5px solid ${C.borderLt}` },
  attrName:   { fontSize: 8, fontFamily: 'Helvetica-Bold', color: C.text, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Estado (broken / willpower)
  stateBox:   { flex: 1, border: `1px solid ${C.border}`, borderRadius: 2, backgroundColor: C.white, padding: 6, alignItems: 'center' },
  stateVal:   { fontSize: 14, fontFamily: 'Helvetica-Bold', color: C.text },
  stateLbl:   { fontSize: 6, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 2 },

  // Perícias
  skillRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2.5, borderBottom: `0.5px solid ${C.borderLt}` },
  skillName:  { fontSize: 7.5, color: C.text, flex: 1 },
  skillBox:   { width: 18, height: 14, border: `1px solid ${C.border}`, borderRadius: 2, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  skillNum:   { fontSize: 8, fontFamily: 'Helvetica-Bold', color: C.text },
  pip:        { width: 6, height: 6, borderRadius: 3, border: `1px solid ${C.amber}`, marginRight: 2 },
  pipFilled:  { backgroundColor: C.amber },

  // XP checkboxes
  xpRow:      { flexDirection: 'row', gap: 3, marginTop: 4 },
  xpBox:      { width: 11, height: 11, border: `1.5px solid ${C.border}`, borderRadius: 1, backgroundColor: C.white },
  xpFilled:   { backgroundColor: C.teal, borderColor: C.teal },

  // Itens menores
  miniCard:   { border: `0.75px solid ${C.border}`, borderRadius: 2, backgroundColor: C.white, padding: 5, marginBottom: 4 },
  miniRow:    { flexDirection: 'row', gap: 6 },
  miniCol:    { flex: 1 },
  miniItem:   { fontSize: 7.5, color: C.text, paddingVertical: 2, borderBottom: `0.5px solid ${C.borderLt}` },
  miniEmpty:  { fontSize: 8, color: C.light, fontFamily: 'Helvetica-Oblique' },

  // Armas
  armRow:     { flexDirection: 'row', paddingVertical: 3, borderBottom: `0.5px solid ${C.borderLt}`, alignItems: 'center' },
  armHead:    { fontSize: 6.5, fontFamily: 'Helvetica-Bold', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
})

// ─── Helpers ──────────────────────────────────────────────────────────────────
function SecBar({ label }) {
  return <View style={s.secBar}><Text style={s.secLabel}>{label}</Text></View>
}

function ValBox({ value }) {
  return (
    <View style={s.valBox}>
      {value > 0 ? <Text style={s.valNum}>{value}</Text> : null}
    </View>
  )
}

function FieldText({ label, value }) {
  if (!value) return null
  return (
    <View style={{ marginBottom: 6 }}>
      {label && <Text style={s.fLabel}>{label}</Text>}
      <Text style={s.fValue}>{value}</Text>
    </View>
  )
}

function Pips({ lvl = 0, max = 3 }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {Array.from({ length: max }).map((_, i) => (
        <View key={i} style={[s.pip, i < lvl && s.pipFilled]} />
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

  // Suporta legado (objeto) e wizard (array)
  const attrs = char.attrs
    ? char.attrs
    : char.attributes
      ? Object.fromEntries(char.attributes.map(a => [a.k, a.cur ?? 0]))
      : {}
  const attrKeys   = Object.keys(attrs)
  const maxAttrVal = Math.max(0, ...attrKeys.map(k => attrs[k] || 0))

  const today = new Date().toLocaleDateString('pt-BR')

  return (
    <Document title={`Ficha — ${char.char}`} author="Ligalatica">
      <Page size="A4" style={s.page}>

        {/* ── Header escuro: só logo + badge ───────────────────── */}
        <View style={s.header}>
          {logo3 ? <Image src={logo3} style={s.logo3} /> : <Text style={s.logoText}>LIGALATICA</Text>}
          <Text style={s.hBadge}>{char.sistema?.toUpperCase() || 'YZE'}</Text>
        </View>

        {/* ── Hero claro: identidade do personagem ──────────────── */}
        <View style={s.hero}>
          <Text style={s.hName}>{char.char || '—'}</Text>
          {char.role  && <Text style={s.hRole}>{char.role}</Text>}
          {char.concept && <Text style={s.hConcept}>{char.concept}</Text>}
          <View style={s.hMetaRow}>
            {char.name && (
              <View style={s.hMetaCol}>
                <Text style={s.hMetaLabel}>Jogador</Text>
                <Text style={s.hMetaValue}>{char.name}</Text>
              </View>
            )}
            {char.camp && (
              <View style={s.hMetaCol}>
                <Text style={s.hMetaLabel}>Campanha</Text>
                <Text style={s.hMetaValue}>{char.camp}</Text>
              </View>
            )}
            <View style={s.hMetaCol}>
              <Text style={s.hMetaLabel}>XP</Text>
              <Text style={s.hXpValue}>{xp}</Text>
            </View>
          </View>
        </View>

        {/* ── Body: 2 colunas ───────────────────────────────────── */}
        <View style={[s.body, s.cols]}>

          {/* ════ COLUNA ESQUERDA ════ */}
          <View style={s.colL}>

            {/* Narrativo — só campos preenchidos */}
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
                <View style={[s.miniCard, { marginBottom: 6 }]}>
                  {talents.map((t, i) => (
                    <View key={i} style={{ marginBottom: 4 }}>
                      <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: C.amber }}>{t.n}</Text>
                      {t.desc && <Text style={{ fontSize: 7, color: C.muted, lineHeight: 1.35 }}>{t.desc}</Text>}
                      {i < talents.length - 1 && <View style={{ borderBottom: `0.5px solid ${C.borderLt}`, marginTop: 3 }} />}
                    </View>
                  ))}
                </View>
              </>
            )}

            {/* Equipamento */}
            {gear.length > 0 && (
              <>
                <SecBar label="Equipamento" />
                <View style={[s.miniCard, { marginBottom: 6 }]}>
                  {gear.map((g, i) => (
                    <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2, borderBottom: `0.5px solid ${C.borderLt}` }}>
                      <Text style={s.miniItem}>{g.n}</Text>
                      <Text style={{ fontSize: 7, color: C.muted }}>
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
                <View style={[s.miniCard, { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.armHead}>Nome</Text>
                    <Text style={{ fontSize: 8, color: C.text, marginTop: 2 }}>{char.armor.name}</Text>
                  </View>
                  {char.armor.rating > 0 && (
                    <View style={{ width: 44 }}>
                      <Text style={s.armHead}>RA</Text>
                      <Text style={{ fontSize: 11, fontFamily: 'Helvetica-Bold', color: C.text }}>{char.armor.rating}</Text>
                    </View>
                  )}
                  <View style={{ width: 50 }}>
                    <Text style={s.armHead}>Degradação</Text>
                    <Text style={{ fontSize: 8, color: C.text }}>{char.armor.degraded ?? 0}/3</Text>
                  </View>
                </View>
              </>
            )}

          </View>

          {/* ════ COLUNA DIREITA ════ */}
          <View style={s.colR}>

            {/* Atributos */}
            <SecBar label="Atributos" />
            <View style={[s.miniCard, { marginBottom: 8 }]}>
              {attrKeys.map((a, i) => {
                const isTop = attrs[a] === maxAttrVal && maxAttrVal > 0
                return (
                  <View key={a} style={[s.attrRow, i === attrKeys.length - 1 && { borderBottom: 'none' }]}>
                    <Text style={[s.attrName, isTop && { color: C.amber }]}>{a}</Text>
                    <ValBox value={attrs[a] || 0} />
                  </View>
                )
              })}
            </View>

            {/* Estado */}
            <SecBar label="Estado" />
            <View style={[s.miniRow, { marginBottom: 8 }]}>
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
            <View style={[s.miniCard, { marginBottom: 8 }]}>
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
              <Text style={{ fontSize: 7, color: C.muted }}>XP gasto: {char.xpSpent || 0}</Text>
              <View style={s.xpRow}>
                {Array.from({ length: 10 }).map((_, i) => (
                  <View key={i} style={[s.xpBox, i < (xp % 10) && s.xpFilled]} />
                ))}
              </View>
            </View>

          </View>

        </View>

        {/* ── Footer ────────────────────────────────────────────── */}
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
