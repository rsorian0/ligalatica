/**
 * FichaPDF.jsx — Template PDF YZE (Year Zero Engine)
 * Identidade visual Ligalatica: Courier Prime + Silkscreen, paleta night/parch/gold.
 */
import { Document, Page, View, Text, Image, StyleSheet, Font, pdf } from '@react-pdf/renderer'

// ─── Fontes via jsDelivr (TTF — WOFF2 não suportado pelo fontkit do renderer) ─
// jsDelivr serve TTF direto do repositório Google Fonts.
// O browser tem acesso ao CDN; geração de PDF offline não funcionará sem cache.
const _CDN = 'https://cdn.jsdelivr.net/gh/google/fonts/ofl'
Font.register({ family: 'Courier Prime', fonts: [
  { src: `${_CDN}/courierprime/CourierPrime-Regular.ttf` },
  { src: `${_CDN}/courierprime/CourierPrime-Bold.ttf`,        fontWeight: 700 },
  { src: `${_CDN}/courierprime/CourierPrime-Italic.ttf`,      fontStyle: 'italic' },
  { src: `${_CDN}/courierprime/CourierPrime-BoldItalic.ttf`,  fontWeight: 700, fontStyle: 'italic' },
]})
Font.register({ family: 'Silkscreen', fonts: [
  { src: `${_CDN}/silkscreen/Silkscreen-Regular.ttf` },
  { src: `${_CDN}/silkscreen/Silkscreen-Bold.ttf`, fontWeight: 700 },
]})

// ─── Paleta — tokens do app (src/constants/theme.js) ─────────────────────────
const C = {
  // Fundos
  parch:      '#F3EAD8',   // fundo da página — app C.parch
  night:      '#1E2A44',   // header/footer    — app C.night
  nightLight: '#26355a',   // barras de seção  — app C.nightLight
  white:      '#FFFFFF',   // fundo de cards/campos

  // Texto
  text:       '#1E2A44',   // texto principal (night sobre parch)
  textMuted:  '#5a6a8a',   // texto secundário

  // Acentos
  gold:       '#D4A65A',   // acento principal — app C.gold
  goldLight:  '#e8c07a',   // gold claro       — app C.goldLight
  emerald:    '#3FA36C',   // positivo/fills   — app C.emerald
  red:        '#e05252',   // perigo           — app C.red
  amber:      '#f59e0b',   // aviso            — app C.amber
}

// ─── Estilos ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page:       { backgroundColor: C.parch, fontFamily: 'Courier Prime', color: C.text, fontSize: 8 },

  // Header / Footer
  header:     { backgroundColor: C.night, paddingHorizontal: 20, paddingVertical: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo3:      { height: 16, width: 96 },
  logoText:   { fontSize: 10, fontFamily: 'Silkscreen', fontWeight: 700, color: C.gold, letterSpacing: 2 },
  hBadge:     { color: C.gold, paddingHorizontal: 6, paddingVertical: 2, fontSize: 7, fontFamily: 'Silkscreen', border: `1px solid ${C.gold}60` },

  // Hero — faixa clara abaixo do header
  hero:       { backgroundColor: C.parch, paddingHorizontal: 20, paddingVertical: 10, borderBottom: `1.5px solid ${C.gold}50` },
  hName:      { fontSize: 20, fontFamily: 'Courier Prime', fontWeight: 700, color: C.text, lineHeight: 1.1, marginBottom: 1 },
  hRole:      { fontSize: 9,  fontFamily: 'Silkscreen', color: C.gold, marginBottom: 2 },
  hConcept:   { fontSize: 8,  fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.textMuted, marginBottom: 6 },
  hMetaRow:   { flexDirection: 'row', gap: 20 },
  hMetaCol:   { flexDirection: 'column' },
  hMetaLabel: { fontSize: 6, fontFamily: 'Silkscreen', color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 1 },
  hMetaValue: { fontSize: 8, fontFamily: 'Courier Prime', color: C.text },
  hXpValue:   { fontSize: 14, fontFamily: 'Courier Prime', fontWeight: 700, color: C.gold, lineHeight: 1 },

  footer:     { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: C.night, paddingHorizontal: 20, paddingVertical: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo1:      { height: 12, width: 15 },
  footText:   { fontSize: 6.5, fontFamily: 'Courier Prime', color: `${C.parch}90` },

  // Body
  body:       { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
  cols:       { flexDirection: 'row', gap: 10 },
  colL:       { flex: 56 },
  colR:       { flex: 44 },

  // Barra de seção
  secBar:     { backgroundColor: C.nightLight, paddingHorizontal: 7, paddingVertical: 3, marginBottom: 5 },
  secLabel:   { fontSize: 7, fontFamily: 'Silkscreen', color: C.gold, textTransform: 'uppercase', letterSpacing: 1.4 },

  // Caixa de valor
  valBox:     { width: 22, height: 18, border: `1.5px solid ${C.gold}60`, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  valNum:     { fontSize: 11, fontFamily: 'Courier Prime', fontWeight: 700, color: C.text, lineHeight: 1 },

  // Campos de texto
  fLabel:     { fontSize: 6, fontFamily: 'Silkscreen', color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 2 },
  fValue:     { fontSize: 8, fontFamily: 'Courier Prime', color: C.text, lineHeight: 1.4, paddingBottom: 2, borderBottom: `0.75px solid ${C.gold}40` },

  // Info block
  infoBlock:  { border: `1px solid ${C.gold}40`, backgroundColor: C.white, padding: 7, marginBottom: 6 },
  infoRow:    { flexDirection: 'row', gap: 8, marginTop: 6 },
  infoHalf:   { flex: 1 },

  // Atributos
  attrRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, borderBottom: `0.5px solid ${C.gold}30` },
  attrName:   { fontSize: 8, fontFamily: 'Courier Prime', fontWeight: 700, color: C.text, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Estado (broken / willpower)
  stateBox:   { flex: 1, border: `1px solid ${C.gold}40`, backgroundColor: C.white, padding: 6, alignItems: 'center' },
  stateVal:   { fontSize: 14, fontFamily: 'Courier Prime', fontWeight: 700, color: C.text },
  stateLbl:   { fontSize: 6, fontFamily: 'Silkscreen', color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 2 },

  // Perícias
  skillRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2.5, borderBottom: `0.5px solid ${C.gold}30` },
  skillName:  { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.text, flex: 1 },
  skillBox:   { width: 18, height: 14, border: `1px solid ${C.gold}60`, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  skillNum:   { fontSize: 8, fontFamily: 'Courier Prime', fontWeight: 700, color: C.text },

  // XP checkboxes
  xpRow:      { flexDirection: 'row', gap: 3, marginTop: 4 },
  xpBox:      { width: 11, height: 11, border: `1.5px solid ${C.gold}60`, backgroundColor: C.white },
  xpFilled:   { backgroundColor: C.gold, borderColor: C.gold },

  // Cards menores
  miniCard:   { border: `0.75px solid ${C.gold}40`, backgroundColor: C.white, padding: 5, marginBottom: 4 },
  miniRow:    { flexDirection: 'row', gap: 6 },
  miniCol:    { flex: 1 },
  miniItem:   { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.text, paddingVertical: 2, borderBottom: `0.5px solid ${C.gold}25` },
  miniEmpty:  { fontSize: 8, fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.textMuted },

  // Armas
  armRow:     { flexDirection: 'row', paddingVertical: 3, borderBottom: `0.5px solid ${C.gold}30`, alignItems: 'center' },
  armHead:    { fontSize: 6.5, fontFamily: 'Silkscreen', color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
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

/** Pips de nível — unicode ● / ○ em Courier Prime */
function Pips({ lvl = 0, max = 3 }) {
  return (
    <Text style={{ fontFamily: 'Courier Prime', fontSize: 9, color: C.gold, letterSpacing: 1 }}>
      {Array.from({ length: max }).map((_, i) => i < lvl ? '●' : '○').join(' ')}
    </Text>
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
  const attrKeys   = Object.keys(attrs)
  const maxAttrVal = Math.max(0, ...attrKeys.map(k => attrs[k] || 0))

  const today = new Date().toLocaleDateString('pt-BR')

  return (
    <Document title={`Ficha — ${char.char}`} author="Ligalatica">
      <Page size="A4" style={s.page}>

        {/* ── Header ───────────────────────────────────────────── */}
        <View style={s.header}>
          {logo3 ? <Image src={logo3} style={s.logo3} /> : <Text style={s.logoText}>LIGALATICA</Text>}
          <Text style={s.hBadge}>{char.sistema?.toUpperCase() || 'YZE'}</Text>
        </View>

        {/* ── Hero ─────────────────────────────────────────────── */}
        <View style={s.hero}>
          <Text style={s.hName}>{char.char || '—'}</Text>
          {char.role    && <Text style={s.hRole}>{char.role}</Text>}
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

        {/* ── Body: 2 colunas ──────────────────────────────────── */}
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
                <View style={[s.miniCard, { marginBottom: 6 }]}>
                  {talents.map((t, i) => (
                    <View key={i} style={{ marginBottom: 4 }}>
                      <Text style={{ fontSize: 7.5, fontFamily: 'Courier Prime', fontWeight: 700, color: C.gold }}>{t.n}</Text>
                      {t.desc && <Text style={{ fontSize: 7, fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.textMuted, lineHeight: 1.35 }}>{t.desc}</Text>}
                      {i < talents.length - 1 && <View style={{ borderBottom: `0.5px solid ${C.gold}25`, marginTop: 3 }} />}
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
                    <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2, borderBottom: `0.5px solid ${C.gold}25` }}>
                      <Text style={s.miniItem}>{g.n}</Text>
                      <Text style={{ fontSize: 7, fontFamily: 'Courier Prime', color: C.textMuted }}>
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
                    <Text style={{ fontSize: 8, fontFamily: 'Courier Prime', color: C.text, marginTop: 2 }}>{char.armor.name}</Text>
                  </View>
                  {char.armor.rating > 0 && (
                    <View style={{ width: 44 }}>
                      <Text style={s.armHead}>RA</Text>
                      <Text style={{ fontSize: 11, fontFamily: 'Courier Prime', fontWeight: 700, color: C.text }}>{char.armor.rating}</Text>
                    </View>
                  )}
                  <View style={{ width: 50 }}>
                    <Text style={s.armHead}>Degradação</Text>
                    <Text style={{ fontSize: 8, fontFamily: 'Courier Prime', color: C.text }}>{char.armor.degraded ?? 0}/3</Text>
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
                    <Text style={[s.attrName, isTop && { color: C.gold }]}>{a}</Text>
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
              <Text style={{ fontSize: 7, fontFamily: 'Courier Prime', color: C.textMuted }}>XP gasto: {char.xpSpent || 0}</Text>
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
