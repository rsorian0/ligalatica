/**
 * FichaVaesenPDF.jsx — Template PDF Vaesen
 * Identidade visual Ligalatica: Courier Prime + Silkscreen, paleta night/parch/gold.
 * Vaesen tem acentos específicos: emerald (físico) e arcane (mental).
 */
import { Document, Page, View, Text, Image, StyleSheet, Font, pdf } from '@react-pdf/renderer'
import { VAESEN_ATTRS, VAESEN_SKILLS } from '../../constants/vaesen.js'
import { VAESEN_ARCHETYPES } from '../wizards/FichaWizardVaesen.jsx'

// ─── Fontes via jsDelivr (TTF — WOFF2 não suportado pelo fontkit do renderer) ─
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

// ─── Paleta — tokens do app + acentos Vaesen ─────────────────────────────────
const C = {
  // Fundos
  parch:      '#F3EAD8',   // fundo da página   — app C.parch
  night:      '#1E2A44',   // header/footer      — app C.night
  nightLight: '#26355a',   // barras de seção    — app C.nightLight
  white:      '#FFFFFF',   // fundo de cards

  // Texto
  text:       '#1E2A44',   // texto principal (night sobre parch)
  textMuted:  '#5a6a8a',   // texto secundário

  // Acentos Ligalatica
  gold:       '#D4A65A',   // acento principal   — app C.gold
  goldLight:  '#e8c07a',   // gold claro         — app C.goldLight
  emerald:    '#3FA36C',   // físico/positivo    — app C.emerald
  arcane:     '#7158B5',   // mental/sobrenatural — app C.arcane
  red:        '#e05252',   // condições críticas — app C.red
  amber:      '#f59e0b',   // aviso              — app C.amber
}

const RECURSOS_LABEL = ['','Miserável','Pobre','Humilde','Estável','Próspero','Abastado','Rico','Opulento']

// Perícias agrupadas por atributo (ordem da ficha oficial)
const SKILLS_BY_ATTR = {
  'Físico':   ['Agilidade', 'Combate Corpo a Corpo', 'Força'],
  'Precisão': ['Combate à Distância', 'Furtividade', 'Medicina'],
  'Lógica':   ['Aprendizado', 'Investigação', 'Vigilância'],
  'Empatia':  ['Inspiração', 'Manipulação', 'Observação'],
}

// ─── Estilos ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page:        { backgroundColor: C.parch, fontFamily: 'Courier Prime', color: C.text, fontSize: 8 },

  // Header/Footer
  header:      { backgroundColor: C.night, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
  hRow1:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  hRow2:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  logo3:       { height: 16, width: 96 },
  logoText:    { fontSize: 10, fontFamily: 'Silkscreen', fontWeight: 700, color: C.gold, letterSpacing: 2 },
  hBadge:      { color: C.gold, paddingHorizontal: 6, paddingVertical: 2, fontSize: 7, fontFamily: 'Silkscreen', border: `1px solid ${C.gold}60` },
  hName:       { fontSize: 18, fontFamily: 'Courier Prime', fontWeight: 700, color: C.gold, lineHeight: 1.1 },
  hMeta:       { fontSize: 7.5, fontFamily: 'Courier Prime', color: `${C.parch}80`, marginTop: 2 },
  hXp:         { fontSize: 7.5, fontFamily: 'Silkscreen', color: `${C.parch}80` },
  footer:      { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: C.night, paddingHorizontal: 20, paddingVertical: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo1:       { height: 12, width: 15 },
  footText:    { fontSize: 6.5, fontFamily: 'Courier Prime', color: `${C.parch}90` },

  // Body
  body:        { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
  cols:        { flexDirection: 'row', gap: 10 },
  colL:        { flex: 56 },
  colR:        { flex: 44 },

  // Barra de seção
  secBar:      { backgroundColor: C.nightLight, paddingHorizontal: 7, paddingVertical: 3, marginBottom: 5 },
  secLabel:    { fontSize: 7, fontFamily: 'Silkscreen', color: C.gold, textTransform: 'uppercase', letterSpacing: 1.4 },

  // Caixa de valor
  valBox:      { width: 22, height: 18, border: `1.5px solid ${C.gold}60`, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  valNum:      { fontSize: 11, fontFamily: 'Courier Prime', fontWeight: 700, color: C.text, lineHeight: 1 },
  valEmpty:    { fontSize: 8, fontFamily: 'Courier Prime', color: C.textMuted },

  // Campo de texto
  fLabel:      { fontSize: 6, fontFamily: 'Silkscreen', color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 2 },
  fValue:      { fontSize: 8, fontFamily: 'Courier Prime', color: C.text, lineHeight: 1.4, paddingBottom: 2, borderBottom: `0.75px solid ${C.gold}40` },

  // Info block
  infoBlock:   { border: `1px solid ${C.gold}40`, backgroundColor: C.white, padding: 7, marginBottom: 6 },
  infoRow:     { flexDirection: 'row', gap: 8, marginTop: 6 },
  infoHalf:    { flex: 1 },

  // Atributo row
  attrRow:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, borderBottom: `0.5px solid ${C.gold}30` },
  attrName:    { fontSize: 8, fontFamily: 'Courier Prime', fontWeight: 700, color: C.text, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Círculo de condição
  condRow:     { flexDirection: 'row', alignItems: 'center', paddingVertical: 3, borderBottom: `0.5px solid ${C.gold}25` },
  condCirc:    { width: 11, height: 11, borderRadius: 6, border: `1.5px solid ${C.gold}60`, marginRight: 6 },
  condCircFis: { backgroundColor: C.red, borderColor: C.red },
  condCircMen: { backgroundColor: C.arcane, borderColor: C.arcane },
  condName:    { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.text },
  // Rótulo de grupo de condição
  condGroupFis:{ fontSize: 6, fontFamily: 'Silkscreen', color: C.emerald, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 5, marginBottom: 2 },
  condGroupMen:{ fontSize: 6, fontFamily: 'Silkscreen', color: C.arcane,  textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 5, marginBottom: 2 },

  // Perícia
  skillAttrLbl:{ fontSize: 6, fontFamily: 'Silkscreen', color: C.emerald, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 4, marginBottom: 2 },
  skillRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2.5, borderBottom: `0.5px solid ${C.gold}25` },
  skillName:   { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.text, flex: 1 },
  skillStar:   { fontSize: 8, color: C.gold, marginRight: 2 },
  skillBox:    { width: 18, height: 14, border: `1px solid ${C.gold}60`, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  skillNum:    { fontSize: 8, fontFamily: 'Courier Prime', fontWeight: 700, color: C.text },

  // XP checkboxes
  xpRow:       { flexDirection: 'row', gap: 3, marginTop: 4 },
  xpBox:       { width: 11, height: 11, border: `1.5px solid ${C.gold}60`, backgroundColor: C.white },
  xpFilled:    { backgroundColor: C.gold, borderColor: C.gold },

  // Cards menores
  miniCard:    { border: `0.75px solid ${C.gold}40`, backgroundColor: C.white, padding: 5, marginBottom: 4 },
  miniRow:     { flexDirection: 'row', gap: 6 },
  miniCol:     { flex: 1 },
  miniItem:    { fontSize: 8, fontFamily: 'Courier Prime', color: C.text, paddingVertical: 2, borderBottom: `0.5px solid ${C.gold}25` },
  miniLabel:   { fontSize: 7, fontFamily: 'Silkscreen', color: C.textMuted },
  miniEmpty:   { fontSize: 8, fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.textMuted },

  // Armas
  armRow:      { flexDirection: 'row', paddingVertical: 3, borderBottom: `0.5px solid ${C.gold}30`, alignItems: 'center' },
  armCell:     { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.text },
  armHead:     { fontSize: 6.5, fontFamily: 'Silkscreen', color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
})

// ─── Helpers ──────────────────────────────────────────────────────────────────
function SecBar({ label }) {
  return <View style={s.secBar}><Text style={s.secLabel}>{label}</Text></View>
}

function ValBox({ value }) {
  return (
    <View style={s.valBox}>
      {value > 0
        ? <Text style={s.valNum}>{value}</Text>
        : <Text style={s.valEmpty}>—</Text>
      }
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

/** Condição física — círculo vazio ou vermelho */
function CondFis({ label, checked }) {
  return (
    <View style={s.condRow}>
      <View style={[s.condCirc, checked && s.condCircFis]} />
      <Text style={s.condName}>{label}</Text>
    </View>
  )
}

/** Condição mental — círculo vazio ou arcano */
function CondMen({ label, checked }) {
  return (
    <View style={s.condRow}>
      <View style={[s.condCirc, checked && s.condCircMen]} />
      <Text style={s.condName}>{label}</Text>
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

// ─── Condições ────────────────────────────────────────────────────────────────
const COND_FIS = ['Exausto', 'Machucado', 'Ferido', 'Com Risco de Morte']
const COND_MEN = ['Com Medo', 'Perturbado', 'Abalado', 'À Beira do Abismo']

// ─── Documento Vaesen ─────────────────────────────────────────────────────────
function FichaVaesenDoc({ char, logo3, logo1 }) {
  const arch       = VAESEN_ARCHETYPES.find(a => a.v === char.arquétipo) || VAESEN_ARCHETYPES[0]
  const skills     = char.skills   || VAESEN_SKILLS.map(n => ({ n, lvl: 0 }))
  const talents    = char.talents  || []
  const gear       = char.gear     || []
  const defeitos   = char.defeitos   || []
  const revelacoes = char.revelacoes || []
  const fisicas    = char.condicoesFisicas || [false, false, false, false]
  const mentais    = char.condicoesMentais || [false, false, false, false]
  const souvenir   = char.souvenir || {}
  const recursos   = char.recursos ?? 2
  const capital    = char.capital  ?? 0
  const xp         = char.xp      ?? 0

  const attrLookup = char.attrs
    ? char.attrs
    : char.attributes
      ? Object.fromEntries(char.attributes.map(a => [a.k, a.cur ?? 0]))
      : {}
  const attrMap = { 'Físico': 'fisico', 'Precisão': 'precisao', 'Lógica': 'logica', 'Empatia': 'empatia' }
  const getAttr = (a) => attrLookup[attrMap[a]] ?? attrLookup[a] ?? 0

  const skillMap = Object.fromEntries(skills.map(sk => [sk.n, sk.lvl || 0]))
  const getSkill = (n) => skillMap[n] ?? 0

  const today = new Date().toLocaleDateString('pt-BR')

  return (
    <Document title={`Ficha Vaesen — ${char.char}`} author="Ligalatica">
      <Page size="A4" style={s.page}>

        {/* ── Header ───────────────────────────────────────────── */}
        <View style={s.header}>
          <View style={s.hRow1}>
            {logo3 ? <Image src={logo3} style={s.logo3} /> : <Text style={s.logoText}>LIGALATICA</Text>}
            <Text style={s.hBadge}>VAESEN</Text>
          </View>
          <View style={s.hRow2}>
            <View style={{ flex: 1 }}>
              <Text style={s.hName}>{char.char || '—'}</Text>
              <Text style={s.hMeta}>
                {arch?.label || char.arquétipo || ''}
                {char.faixaEtaria ? `  ·  ${char.faixaEtaria}` : ''}
                {char.name ? `  ·  Jogador: ${char.name}` : ''}
              </Text>
              {char.camp && <Text style={s.hMeta}>Campanha: {char.camp}</Text>}
            </View>
            <Text style={s.hXp}>XP: {xp}</Text>
          </View>
        </View>

        {/* ── Body: 2 colunas ──────────────────────────────────── */}
        <View style={[s.body, s.cols]}>

          {/* ════ COLUNA ESQUERDA ════ */}
          <View style={s.colL}>

            <FieldText label="Motivação"       value={char.motivacao} />
            <FieldText label="Trauma / Visão"  value={char.trauma} />
            <FieldText label="Segredo Sombrio" value={char.segredoSombrio} />
            <FieldText label="Aparência"       value={char.aparencia} />
            <FieldText label="Biografia"       value={char.bio} />

            {/* Talentos */}
            {talents.length > 0 && (
              <>
                <SecBar label="Talentos" />
                <View style={[s.miniCard, { marginBottom: 6 }]}>
                  {talents.map((t, i) => (
                    <View key={i} style={{ marginBottom: 4 }}>
                      <Text style={{ fontSize: 7.5, fontFamily: 'Courier Prime', fontWeight: 700, color: C.emerald }}>{t.n}</Text>
                      {t.desc && <Text style={{ fontSize: 7, fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.textMuted, lineHeight: 1.35 }}>{t.desc}</Text>}
                      {i < talents.length - 1 && <View style={{ borderBottom: `0.5px solid ${C.gold}25`, marginTop: 3 }} />}
                    </View>
                  ))}
                </View>
              </>
            )}

            {/* Revelações & Defeitos */}
            {(revelacoes.length > 0 || defeitos.length > 0) && (
              <>
                <SecBar label="Revelações & Defeitos" />
                <View style={[s.miniCard, { marginBottom: 6 }]}>
                  {[...revelacoes.map(r => ({...r, tipo:'rev'})), ...defeitos.map(d => ({...d, tipo:'def'}))].map((item, i) => (
                    <View key={i} style={{ marginBottom: 4 }}>
                      <Text style={{ fontSize: 7.5, fontFamily: 'Courier Prime', fontWeight: 700, color: item.tipo === 'rev' ? C.emerald : C.red }}>{item.n}</Text>
                      {item.desc && <Text style={{ fontSize: 7, fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.textMuted, lineHeight: 1.35 }}>{item.desc}</Text>}
                      {i < (revelacoes.length + defeitos.length) - 1 && <View style={{ borderBottom: `0.5px solid ${C.gold}25`, marginTop: 3 }} />}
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
                      {g.w && <Text style={{ fontSize: 7, fontFamily: 'Courier Prime', color: C.textMuted }}>Peso {g.w}</Text>}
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
                      <Text style={s.armHead}>Proteção</Text>
                      <Text style={{ fontSize: 11, fontFamily: 'Courier Prime', fontWeight: 700, color: C.text }}>{char.armor.rating}</Text>
                    </View>
                  )}
                </View>
              </>
            )}

            {/* Souvenir */}
            {souvenir.desc && (
              <>
                <SecBar label="Souvenir" />
                <View style={s.miniCard}>
                  <Text style={{ fontSize: 8, fontFamily: 'Courier Prime', color: C.text, lineHeight: 1.4 }}>{souvenir.desc}</Text>
                  {souvenir.usadoNestaSessao && (
                    <Text style={{ fontSize: 6.5, fontFamily: 'Silkscreen', color: C.amber, marginTop: 2 }}>✓ Usado nesta sessão</Text>
                  )}
                </View>
              </>
            )}

          </View>

          {/* ════ COLUNA DIREITA ════ */}
          <View style={s.colR}>

            {/* Atributos */}
            <SecBar label="Atributos" />
            <View style={[s.miniCard, { marginBottom: 8 }]}>
              {VAESEN_ATTRS.map((a, i) => (
                <View key={a} style={[s.attrRow, i === VAESEN_ATTRS.length-1 && { borderBottom: 'none' }]}>
                  <Text style={s.attrName}>{a}</Text>
                  <ValBox value={getAttr(a)} />
                </View>
              ))}
            </View>

            {/* Recursos & Capital */}
            <SecBar label="Recursos" />
            <View style={[s.miniCard, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }]}>
              <View>
                <Text style={{ fontSize: 7.5, fontFamily: 'Courier Prime', color: C.text }}>{RECURSOS_LABEL[recursos] || `Nível ${recursos}`}</Text>
                <Text style={{ fontSize: 6, fontFamily: 'Courier Prime', color: C.textMuted, marginTop: 1 }}>Capital: {capital}</Text>
              </View>
              <ValBox value={recursos} />
            </View>

            {/* Condições — físico e mental com cores distintas */}
            <SecBar label="Condições" />
            <View style={[s.miniCard, { marginBottom: 8 }]}>
              <Text style={s.condGroupFis}>Físico</Text>
              {COND_FIS.map((c, i) => <CondFis key={i} label={c} checked={fisicas[i]} />)}
              <Text style={s.condGroupMen}>Mental</Text>
              {COND_MEN.map((c, i) => <CondMen key={i} label={c} checked={mentais[i]} />)}
            </View>

            {/* Perícias — agrupadas por atributo */}
            <SecBar label="Perícias" />
            <View style={[s.miniCard, { marginBottom: 8 }]}>
              {VAESEN_ATTRS.map((attr, ai) => (
                <View key={attr} style={{ marginBottom: ai < VAESEN_ATTRS.length-1 ? 4 : 0 }}>
                  <Text style={s.skillAttrLbl}>{attr}</Text>
                  {SKILLS_BY_ATTR[attr].map((skName) => {
                    const isKey = skName === arch?.skillKey
                    const lvl   = getSkill(skName)
                    return (
                      <View key={skName} style={s.skillRow}>
                        {isKey && <Text style={s.skillStar}>★</Text>}
                        <Text style={s.skillName}>{skName}</Text>
                        <View style={s.skillBox}>
                          {lvl > 0 && <Text style={s.skillNum}>{lvl}</Text>}
                        </View>
                      </View>
                    )
                  })}
                </View>
              ))}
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
export async function exportarFichaVaesen(char) {
  const { logo3, logo1 } = await getLogos()
  const blob = await pdf(<FichaVaesenDoc char={char} logo3={logo3} logo1={logo1} />).toBlob()
  const url  = URL.createObjectURL(blob)
  const name = `ficha-vaesen-${(char.char || 'personagem').toLowerCase().replace(/\s+/g, '-')}.pdf`

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream
  if (isIOS) { window.open(url, '_blank'); setTimeout(() => URL.revokeObjectURL(url), 5000); return }

  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
