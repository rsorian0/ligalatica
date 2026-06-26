/**
 * FichaVaesenPDF.jsx — Template PDF Vaesen
 * Design monocromático para impressão: branco + preto, tipografia Ligalatica.
 */
import { Document, Page, View, Text, Image, StyleSheet, Font, pdf } from '@react-pdf/renderer'
import { VAESEN_ATTRS, VAESEN_SKILLS } from '../../constants/vaesen.js'
import { VAESEN_ARCHETYPES } from '../wizards/FichaWizardVaesen.jsx'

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
  bg:     '#FFFFFF',
  ink:    '#111111',
  muted:  '#555555',
  border: '#999999',
  rule:   '#CCCCCC',
}

const RECURSOS_LABEL = ['','Miserável','Pobre','Humilde','Estável','Próspero','Abastado','Rico','Opulento']

const SKILLS_BY_ATTR = {
  'Físico':   ['Agilidade', 'Combate Corpo a Corpo', 'Força'],
  'Precisão': ['Combate à Distância', 'Furtividade', 'Medicina'],
  'Lógica':   ['Aprendizado', 'Investigação', 'Vigilância'],
  'Empatia':  ['Inspiração', 'Manipulação', 'Observação'],
}

// ─── Estilos ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page:       { backgroundColor: C.bg, fontFamily: 'Courier Prime', color: C.ink, fontSize: 8, paddingTop: 16 },

  // ── Header ──────────────────────────────────────────────────────────────────
  header:     { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10, borderBottom: `0.75px solid ${C.border}` },
  hTopRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  logoText:   { fontSize: 9, fontFamily: 'Silkscreen', fontWeight: 700, color: '#D4A65A', letterSpacing: 3 },
  logo3:      { height: 18, width: 112 },
  hBadgeWrap: { border: `0.75px solid ${C.border}`, paddingHorizontal: 5, paddingVertical: 3, alignItems: 'center', justifyContent: 'center' },
  hBadge:     { fontSize: 6.5, fontFamily: 'Silkscreen', color: C.muted, letterSpacing: 1 },

  hName:      { fontSize: 20, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink, lineHeight: 1.1, marginBottom: 1 },
  hSub:       { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.muted, marginBottom: 2 },
  hMetaRow:   { flexDirection: 'row', gap: 18, marginTop: 3 },
  hMetaLbl:   { fontSize: 5.5, fontFamily: 'Silkscreen', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 1 },
  hMetaVal:   { fontSize: 8, fontFamily: 'Courier Prime', color: C.ink },
  hXpVal:     { fontSize: 8, fontFamily: 'Courier Prime', color: C.ink },

  // ── Footer ──────────────────────────────────────────────────────────────────
  footer:     { position: 'absolute', bottom: 0, left: 0, right: 0, borderTop: `0.75px solid ${C.border}`, paddingHorizontal: 20, paddingVertical: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.bg },
  logo1:      { height: 12, width: 15 },
  footText:   { fontSize: 6.5, fontFamily: 'Courier Prime', color: C.muted },

  // ── Body ────────────────────────────────────────────────────────────────────
  // Stats: absolutamente posicionados (aparecem só na página 1)
  // Narrativa: fluxo normal com marginLeft — nunca é cortada, flui para pág. 2
  body:       { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40 },
  statsCol:   { position: 'absolute', left: 0, top: 0, width: 226 },
  narCol:     { marginLeft: 238 }, // 226 + 12 de gap

  // ── Seção ───────────────────────────────────────────────────────────────────
  secBar:     { borderBottom: `0.75px solid ${C.border}`, marginBottom: 4, paddingBottom: 2, marginTop: 6 },
  secLabel:   { fontSize: 9, fontFamily: 'Silkscreen', color: C.muted, textTransform: 'uppercase', letterSpacing: 1.8 },

  // ── Campos de texto ─────────────────────────────────────────────────────────
  fLabel:     { fontSize: 9, fontFamily: 'Silkscreen', color: C.muted, textTransform: 'uppercase', letterSpacing: 1.8, marginBottom: 1 },
  fValue:     { fontSize: 8, fontFamily: 'Courier Prime', color: C.ink, lineHeight: 1.3, paddingBottom: 2, borderBottom: `0.5px solid ${C.rule}` },

  // ── Caixa de valor ──────────────────────────────────────────────────────────
  valBox:     { width: 22, height: 18, border: `1px solid ${C.ink}`, alignItems: 'center', justifyContent: 'center' },
  valNum:     { fontSize: 11, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink, lineHeight: 1 },

  // ── Atributos ───────────────────────────────────────────────────────────────
  attrRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, borderBottom: `0.5px solid ${C.rule}` },
  attrName:   { fontSize: 8, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink, textTransform: 'uppercase', letterSpacing: 0.5 },

  // ── Condições ───────────────────────────────────────────────────────────────
  condGroup:  { fontSize: 6, fontFamily: 'Silkscreen', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 4, marginBottom: 2 },
  condRow:    { flexDirection: 'row', alignItems: 'center', paddingVertical: 3, borderBottom: `0.5px solid ${C.rule}` },
  condCirc:   { width: 10, height: 10, borderRadius: 5, border: `1px solid ${C.ink}`, marginRight: 6 },
  condCircOn: { backgroundColor: C.ink },
  condName:   { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.ink },

  // ── Perícias ────────────────────────────────────────────────────────────────
  skillAttrLbl:{ fontSize: 5.5, fontFamily: 'Silkscreen', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 3, marginBottom: 2 },
  skillRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2.5, borderBottom: `0.5px solid ${C.rule}` },
  skillName:  { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.ink, flex: 1 },
  skillStar:  { fontSize: 7, fontFamily: 'Courier Prime', color: C.muted, marginRight: 2 },
  skillBox:   { width: 18, height: 14, border: `1px solid ${C.ink}`, alignItems: 'center', justifyContent: 'center' },
  skillNum:   { fontSize: 8, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink },

  // ── XP ──────────────────────────────────────────────────────────────────────
  xpRow:      { flexDirection: 'row', gap: 3, marginTop: 4 },
  xpBox:      { width: 11, height: 11, border: `1.5px solid ${C.ink}` },
  xpFilled:   { backgroundColor: C.ink },

  // ── Mini card ───────────────────────────────────────────────────────────────
  miniCard:   { border: `0.75px solid ${C.rule}`, padding: 5, marginBottom: 4 },
  miniRow:    { flexDirection: 'row', gap: 6 },
  miniItem:   { fontSize: 7.5, fontFamily: 'Courier Prime', color: C.ink, paddingVertical: 2, borderBottom: `0.5px solid ${C.rule}` },
  miniEmpty:  { fontSize: 8, fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.muted },
  armHead:    { fontSize: 6, fontFamily: 'Silkscreen', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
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
    <View style={{ marginBottom: 4 }}>
      {label && <Text style={s.fLabel}>{label}</Text>}
      <Text style={s.fValue}>{value}</Text>
    </View>
  )
}

function Cond({ label, checked }) {
  return (
    <View style={s.condRow}>
      <View style={[s.condCirc, checked && s.condCircOn]} />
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
  const getAttr  = (a) => attrLookup[attrMap[a]] ?? attrLookup[a] ?? 0

  const skillMap = Object.fromEntries(skills.map(sk => [sk.n, sk.lvl || 0]))
  const getSkill = (n) => skillMap[n] ?? 0

  const today = new Date().toLocaleDateString('pt-BR')

  return (
    <Document title={`Ficha Vaesen — ${char.char}`} author="Ligalatica">
      <Page size="A4" style={s.page}>

        {/* ── Header ─────────────────────────────────────────────── */}
        <View style={s.header}>
          <View style={s.hTopRow}>
            {logo3 ? <Image src={logo3} style={s.logo3} /> : <Text style={s.logoText}>✦ LIGALATICA</Text>}
            <View style={s.hBadgeWrap}><Text style={s.hBadge}>VAESEN</Text></View>
          </View>
          <Text style={s.hName}>{char.char || '—'}</Text>
          <Text style={s.hSub}>
            {[arch?.label || char.arquétipo, char.faixaEtaria].filter(Boolean).join('  ·  ')}
          </Text>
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

        {/* ── Body: stats absolutos + narrativa em fluxo livre ────── */}
        <View style={s.body}>

          {/* ════ STATS — position:absolute, só aparece na pág. 1 ════ */}
          <View style={s.statsCol}>

            {/* Atributos */}
            <SecBar label="Atributos" />
            <View style={[s.miniCard, { marginBottom: 4 }]}>
              {VAESEN_ATTRS.map((a, i) => (
                <View key={a} style={[s.attrRow, i === VAESEN_ATTRS.length-1 && { borderBottom: 'none' }]}>
                  <Text style={s.attrName}>{a}</Text>
                  <ValBox value={getAttr(a)} />
                </View>
              ))}
            </View>

            {/* Recursos & Capital */}
            <SecBar label="Recursos" />
            <View style={[s.miniCard, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }]}>
              <View>
                <Text style={{ fontSize: 7.5, fontFamily: 'Courier Prime', color: C.ink }}>{RECURSOS_LABEL[recursos] || `Nível ${recursos}`}</Text>
                <Text style={{ fontSize: 6, fontFamily: 'Courier Prime', color: C.muted, marginTop: 1 }}>Capital: {capital}</Text>
              </View>
              <ValBox value={recursos} />
            </View>

            {/* Condições */}
            <SecBar label="Condições" />
            <View style={[s.miniCard, { marginBottom: 4 }]}>
              <Text style={s.condGroup}>Físico</Text>
              {COND_FIS.map((c, i) => <Cond key={i} label={c} checked={fisicas[i]} />)}
              <Text style={s.condGroup}>Mental</Text>
              {COND_MEN.map((c, i) => <Cond key={i} label={c} checked={mentais[i]} />)}
            </View>

            {/* Perícias */}
            <SecBar label="Perícias" />
            <View style={[s.miniCard, { marginBottom: 4 }]}>
              {VAESEN_ATTRS.map((attr, ai) => (
                <View key={attr} style={{ marginBottom: ai < VAESEN_ATTRS.length-1 ? 3 : 0 }}>
                  <Text style={s.skillAttrLbl}>{attr}</Text>
                  {SKILLS_BY_ATTR[attr].map((skName) => {
                    const isKey = skName === arch?.skillKey
                    const lvl   = getSkill(skName)
                    return (
                      <View key={skName} style={s.skillRow}>
                        {isKey && <Text style={s.skillStar}>★ </Text>}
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
            <View style={s.miniCard}>
              <Text style={{ fontSize: 7, fontFamily: 'Courier Prime', color: C.muted }}>XP gasto: {char.xpSpent || 0}</Text>
            </View>

          </View>

          {/* ════ COLUNA DIREITA — Informações ════ */}
          {/* ════ NARRATIVA — fluxo livre, vai para pág. 2 se necessário ════ */}
          <View style={s.narCol}>

            <FieldText label="Motivação"       value={char.motivacao} />
            <FieldText label="Trauma / Visão"  value={char.trauma} />
            <FieldText label="Segredo Sombrio" value={char.segredoSombrio} />
            <FieldText label="Aparência"       value={char.aparencia} />
            <FieldText label="Biografia"       value={char.bio} />

            {/* Talentos */}
            {talents.length > 0 && (
              <View wrap={false}>
                <SecBar label="Talentos" />
                <View style={s.miniCard}>
                  {talents.map((t, i) => (
                    <View key={i} style={{ marginBottom: i < talents.length - 1 ? 4 : 0 }}>
                      <Text style={{ fontSize: 8, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink }}>{t.n}</Text>
                      {t.desc && <Text style={{ fontSize: 8, fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.muted, lineHeight: 1.35 }}>{t.desc}</Text>}
                      {i < talents.length - 1 && <View style={{ borderBottom: `0.5px solid ${C.rule}`, marginTop: 3 }} />}
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Revelações & Defeitos */}
            {(revelacoes.length > 0 || defeitos.length > 0) && (
              <View wrap={false}>
                <SecBar label="Revelações & Defeitos" />
                <View style={s.miniCard}>
                  {[...revelacoes.map(r => ({...r, tipo:'rev'})), ...defeitos.map(d => ({...d, tipo:'def'}))].map((item, i, arr) => (
                    <View key={i} style={{ marginBottom: i < arr.length - 1 ? 4 : 0 }}>
                      <Text style={{ fontSize: 8, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink }}>
                        {item.tipo === 'rev' ? '↑ ' : '↓ '}{item.n}
                      </Text>
                      {item.desc && <Text style={{ fontSize: 8, fontFamily: 'Courier Prime', fontStyle: 'italic', color: C.muted, lineHeight: 1.35 }}>{item.desc}</Text>}
                      {i < arr.length - 1 && <View style={{ borderBottom: `0.5px solid ${C.rule}`, marginTop: 3 }} />}
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Equipamento */}
            {gear.length > 0 && (
              <View wrap={false}>
                <SecBar label="Equipamento" />
                <View style={s.miniCard}>
                  {gear.map((g, i) => (
                    <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2, borderBottom: `0.5px solid ${C.rule}` }}>
                      <Text style={s.miniItem}>{g.n}</Text>
                      {g.w && <Text style={{ fontSize: 7, fontFamily: 'Courier Prime', color: C.muted }}>Peso {g.w}</Text>}
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Armadura */}
            {char.armor?.name && (
              <View wrap={false}>
                <SecBar label="Armadura" />
                <View style={[s.miniCard, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.armHead}>Nome</Text>
                    <Text style={{ fontSize: 8, fontFamily: 'Courier Prime', color: C.ink, marginTop: 2 }}>{char.armor.name}</Text>
                  </View>
                  {char.armor.rating > 0 && (
                    <View style={{ width: 44 }}>
                      <Text style={s.armHead}>Proteção</Text>
                      <Text style={{ fontSize: 11, fontFamily: 'Courier Prime', fontWeight: 700, color: C.ink }}>{char.armor.rating}</Text>
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* Souvenir */}
            {souvenir.desc && (
              <>
                <SecBar label="Souvenir" />
                <View style={s.miniCard}>
                  <Text style={{ fontSize: 9, fontFamily: 'Courier Prime', color: C.ink, lineHeight: 1.4 }}>{souvenir.desc}</Text>
                  {souvenir.usadoNestaSessao && (
                    <Text style={{ fontSize: 6.5, fontFamily: 'Silkscreen', color: C.muted, marginTop: 2 }}>* Usado nesta sessão</Text>
                  )}
                </View>
              </>
            )}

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
