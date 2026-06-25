/**
 * FichaVaesenPDF.jsx — Template PDF Vaesen
 * Inspirado na ficha oficial: 2 colunas, barras de seção, caixas de valor,
 * perícias agrupadas por atributo, checkboxes de condição.
 * Identidade Ligalatica: header/footer escuros com logo.
 */
import { Document, Page, View, Text, Image, StyleSheet, pdf } from '@react-pdf/renderer'
import { VAESEN_ATTRS, VAESEN_SKILLS, VAESEN_SKILL_ATTRS } from '../../constants/vaesen.js'
import { VAESEN_ARCHETYPES } from '../wizards/FichaWizardVaesen.jsx'

// ─── Paleta ───────────────────────────────────────────────────────────────────
const C = {
  dark:     '#1C1810',   // header/footer Ligalatica
  brown:    '#2C1A0E',   // barras de seção
  bg:       '#F5EFE4',   // pergaminho
  white:    '#FFFFFF',
  border:   '#B8A080',   // bordas de campos/caixas
  borderLt: '#D4C4A0',   // bordas sutis
  gold:     '#E8D5A3',   // texto nas barras de seção
  teal:     '#1B4B4B',   // acento Ligalatica (pips, checks)
  tealLt:   '#2A6B6B',   // acento mais claro
  text:     '#1A1208',
  muted:    '#6B5440',
  light:    '#9A8A6A',
  red:      '#8B1A1A',
  green:    '#2C4A2E',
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
  page:        { backgroundColor: C.bg, fontFamily: 'Helvetica', color: C.text, fontSize: 8 },

  // Header/Footer Ligalatica
  header:      { backgroundColor: C.dark, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
  hRow1:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  hRow2:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  logo3:       { height: 16, width: 96 },
  logoText:    { fontSize: 10, fontFamily: 'Helvetica-Bold', color: C.gold, letterSpacing: 2 },
  hBadge:      { color: C.gold, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2, fontSize: 7, fontFamily: 'Helvetica-Bold', border: `1px solid ${C.gold}60` },
  hName:       { fontSize: 18, fontFamily: 'Helvetica-Bold', color: C.gold, lineHeight: 1.1 },
  hMeta:       { fontSize: 7.5, color: '#9A8A6A', marginTop: 2 },
  hXp:         { fontSize: 7.5, color: '#9A8A6A' },
  footer:      { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: C.dark, paddingHorizontal: 20, paddingVertical: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo1:       { height: 12, width: 15 },
  footText:    { fontSize: 6.5, color: '#9A8A6A' },

  // Body
  body:        { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
  cols:        { flexDirection: 'row', gap: 10 },
  colL:        { flex: 56 },
  colR:        { flex: 44 },

  // Barra de seção (estilo ficha oficial)
  secBar:      { backgroundColor: C.brown, paddingHorizontal: 7, paddingVertical: 3, marginBottom: 5 },
  secLabel:    { fontSize: 7, fontFamily: 'Helvetica-Bold', color: C.gold, textTransform: 'uppercase', letterSpacing: 1.4 },

  // Caixa de valor (atributo/perícia)
  valBox:      { width: 22, height: 18, border: `1.5px solid ${C.border}`, borderRadius: 2, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  valNum:      { fontSize: 11, fontFamily: 'Helvetica-Bold', color: C.text, lineHeight: 1 },
  valEmpty:    { fontSize: 8, color: C.light },

  // Campo de texto com linha
  fLabel:      { fontSize: 6, fontFamily: 'Helvetica-Bold', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 2 },
  fValue:      { fontSize: 8, color: C.text, lineHeight: 1.4, paddingBottom: 2, borderBottom: `0.75px solid ${C.border}` },
  fLine:       { height: 14, borderBottom: `0.75px solid ${C.border}`, marginBottom: 4 },
  fLineValue:  { fontSize: 8, color: C.text, paddingBottom: 1 },

  // Info block (nome, idade, arquétipo)
  infoBlock:   { border: `1px solid ${C.border}`, borderRadius: 3, backgroundColor: C.white, padding: 7, marginBottom: 6 },
  infoRow:     { flexDirection: 'row', gap: 8, marginTop: 6 },
  infoHalf:    { flex: 1 },

  // Atributo row
  attrRow:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, borderBottom: `0.5px solid ${C.borderLt}` },
  attrName:    { fontSize: 8, fontFamily: 'Helvetica-Bold', color: C.text, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Círculo de condição
  condRow:     { flexDirection: 'row', alignItems: 'center', paddingVertical: 3, borderBottom: `0.5px solid ${C.borderLt}` },
  condCirc:    { width: 11, height: 11, borderRadius: 6, border: `1.5px solid ${C.border}`, marginRight: 6 },
  condCircFilled: { backgroundColor: C.red, borderColor: C.red },
  condName:    { fontSize: 7.5, color: C.text },
  condGroup:   { fontSize: 6.5, fontFamily: 'Helvetica-Bold', color: C.teal, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 5, marginBottom: 2 },

  // Perícia row
  skillBlock:  { marginBottom: 2 },
  skillAttrLbl:{ fontSize: 6, fontFamily: 'Helvetica-Bold', color: C.tealLt, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 4, marginBottom: 2 },
  skillRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2.5, borderBottom: `0.5px solid ${C.borderLt}` },
  skillName:   { fontSize: 7.5, color: C.text, flex: 1 },
  skillStar:   { fontSize: 8, color: C.gold, marginRight: 2 },
  skillBox:    { width: 18, height: 14, border: `1px solid ${C.border}`, borderRadius: 2, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  skillNum:    { fontSize: 8, fontFamily: 'Helvetica-Bold', color: C.text },

  // XP / Experiência checkboxes
  xpRow:       { flexDirection: 'row', gap: 3, marginTop: 4 },
  xpBox:       { width: 11, height: 11, border: `1.5px solid ${C.border}`, borderRadius: 1, backgroundColor: C.white },
  xpFilled:    { backgroundColor: C.teal, borderColor: C.teal },

  // Seções menores (talentos, equipamento, etc.)
  miniCard:    { border: `0.75px solid ${C.border}`, borderRadius: 2, backgroundColor: C.white, padding: 5, marginBottom: 4 },
  miniRow:     { flexDirection: 'row', gap: 6 },
  miniCol:     { flex: 1 },
  miniItem:    { fontSize: 8, color: C.text, paddingVertical: 2, borderBottom: `0.5px solid ${C.borderLt}` },
  miniLabel:   { fontSize: 7, fontFamily: 'Helvetica-Bold', color: C.muted },
  miniEmpty:   { fontSize: 8, color: C.light, fontFamily: 'Helvetica-Oblique' },

  // Armas table
  armRow:      { flexDirection: 'row', paddingVertical: 3, borderBottom: `0.5px solid ${C.borderLt}`, alignItems: 'center' },
  armCell:     { fontSize: 7.5, color: C.text },
  armHead:     { fontSize: 6.5, fontFamily: 'Helvetica-Bold', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
})

// ─── Helpers ──────────────────────────────────────────────────────────────────
function SecBar({ label }) {
  return (
    <View style={s.secBar}>
      <Text style={s.secLabel}>{label}</Text>
    </View>
  )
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

function FieldText({ label, value, lines = 1 }) {
  return (
    <View style={{ marginBottom: 6 }}>
      {label && <Text style={s.fLabel}>{label}</Text>}
      {value
        ? <Text style={s.fValue}>{value}</Text>
        : Array.from({ length: lines }).map((_, i) => <View key={i} style={s.fLine} />)
      }
    </View>
  )
}

function CondCircle({ label, checked }) {
  return (
    <View style={s.condRow}>
      <View style={[s.condCirc, checked && s.condCircFilled]} />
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

  // Lookup atributos
  const attrLookup = char.attrs
    ? char.attrs
    : char.attributes
      ? Object.fromEntries(char.attributes.map(a => [a.k, a.cur ?? 0]))
      : {}
  const attrMap = { 'Físico': 'fisico', 'Precisão': 'precisao', 'Lógica': 'logica', 'Empatia': 'empatia' }
  const getAttr = (a) => attrLookup[attrMap[a]] ?? attrLookup[a] ?? 0

  // Lookup perícias
  const skillMap = Object.fromEntries(skills.map(sk => [sk.n, sk.lvl || 0]))
  const getSkill = (n) => skillMap[n] ?? 0

  const today = new Date().toLocaleDateString('pt-BR')

  return (
    <Document title={`Ficha Vaesen — ${char.char}`} author="Ligalatica">
      <Page size="A4" style={s.page}>

        {/* ── Header Ligalatica ──────────────────────────────────── */}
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

        {/* ── Body: duas colunas ────────────────────────────────── */}
        <View style={[s.body, s.cols]}>

          {/* ════ COLUNA ESQUERDA ════ */}
          <View style={s.colL}>

            {/* Bloco de informações */}
            <View style={s.infoBlock}>
              <FieldText label="Nome" value={char.char} />
              <View style={s.infoRow}>
                <View style={s.infoHalf}>
                  <FieldText label="Idade / Faixa Etária" value={char.faixaEtaria} />
                </View>
                <View style={s.infoHalf}>
                  <FieldText label="Arquétipo" value={arch?.label || char.arquétipo} />
                </View>
              </View>
            </View>

            {/* Narrativo pessoal */}
            <FieldText label="Motivação"      value={char.motivacao}      lines={2} />
            <FieldText label="Trauma / Visão" value={char.trauma}         lines={2} />
            <FieldText label="Segredo Sombrio" value={char.segredoSombrio} lines={2} />
            {char.aparencia && <FieldText label="Aparência" value={char.aparencia} lines={2} />}

            {/* Relacionamentos */}
            <SecBar label="Relacionamentos" />
            <View style={{ marginBottom: 6 }}>
              {[1,2,3,4].map(i => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 3 }}>
                  <Text style={{ fontSize: 6.5, color: C.muted, width: 22 }}>PJ {i}:</Text>
                  <View style={{ flex: 1, borderBottom: `0.75px solid ${C.border}`, height: 13 }} />
                </View>
              ))}
            </View>

            {/* Talentos | Revelações & Defeitos */}
            <View style={[s.miniRow, { marginBottom: 6 }]}>
              <View style={s.miniCol}>
                <SecBar label="Talentos" />
                <View style={s.miniCard}>
                  {talents.length > 0
                    ? talents.map((t, i) => (
                      <View key={i} style={{ marginBottom: 4 }}>
                        <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: C.teal }}>{t.n}</Text>
                        {t.desc && <Text style={{ fontSize: 7, color: C.muted, lineHeight: 1.35 }}>{t.desc}</Text>}
                        {i < talents.length - 1 && <View style={{ borderBottom: `0.5px solid ${C.borderLt}`, marginTop: 3 }} />}
                      </View>
                    ))
                    : <>
                      <View style={s.fLine} /><View style={s.fLine} /><View style={s.fLine} />
                    </>
                  }
                </View>
              </View>
              <View style={s.miniCol}>
                <SecBar label="Revelações & Defeitos" />
                <View style={s.miniCard}>
                  {[...revelacoes.map(r => ({...r, tipo:'rev'})), ...defeitos.map(d => ({...d, tipo:'def'}))].length > 0
                    ? [...revelacoes.map(r => ({...r, tipo:'rev'})), ...defeitos.map(d => ({...d, tipo:'def'}))].map((item, i) => (
                      <View key={i} style={{ marginBottom: 4 }}>
                        <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: item.tipo === 'rev' ? C.green : C.red }}>{item.n}</Text>
                        {item.desc && <Text style={{ fontSize: 7, color: C.muted, lineHeight: 1.35 }}>{item.desc}</Text>}
                      </View>
                    ))
                    : <>
                      <View style={s.fLine} /><View style={s.fLine} /><View style={s.fLine} />
                    </>
                  }
                </View>
              </View>
            </View>

            {/* Vantagens | Equipamento */}
            <View style={[s.miniRow, { marginBottom: 6 }]}>
              <View style={s.miniCol}>
                <SecBar label="Vantagens" />
                <View style={s.miniCard}>
                  <View style={s.fLine} /><View style={s.fLine} /><View style={s.fLine} />
                </View>
              </View>
              <View style={s.miniCol}>
                <SecBar label="Equipamento" />
                <View style={s.miniCard}>
                  {gear.length > 0
                    ? gear.slice(0, 6).map((g, i) => (
                      <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2, borderBottom: `0.5px solid ${C.borderLt}` }}>
                        <Text style={s.miniItem}>{g.n}</Text>
                        {g.w && <Text style={{ fontSize: 7, color: C.muted }}>{g.w}</Text>}
                      </View>
                    ))
                    : <>
                      <View style={s.fLine} /><View style={s.fLine} /><View style={s.fLine} />
                    </>
                  }
                </View>
              </View>
            </View>

            {/* Armadura */}
            <SecBar label="Armadura" />
            <View style={[s.miniCard, { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }]}>
              <View style={{ flex: 1 }}>
                <Text style={s.armHead}>Nome</Text>
                <View style={{ borderBottom: `0.75px solid ${C.border}`, height: 16 }}>
                  {char.armor?.name && <Text style={{ fontSize: 8, color: C.text }}>{char.armor.name}</Text>}
                </View>
              </View>
              <View style={{ width: 44 }}>
                <Text style={s.armHead}>Proteção</Text>
                <View style={[s.valBox, { width: 36, height: 16 }]}>
                  {char.armor?.rating > 0 && <Text style={s.valNum}>{char.armor.rating}</Text>}
                </View>
              </View>
              <View style={{ width: 44 }}>
                <Text style={s.armHead}>Agilidade</Text>
                <View style={[s.valBox, { width: 36, height: 16 }]} />
              </View>
            </View>

            {/* Armas */}
            <SecBar label="Armas" />
            <View style={s.miniCard}>
              <View style={[s.armRow, { borderBottom: `0.75px solid ${C.border}` }]}>
                <Text style={[s.armHead, { flex: 1 }]}>Nome</Text>
                <Text style={[s.armHead, { width: 28 }]}>Dano</Text>
                <Text style={[s.armHead, { width: 40 }]}>Distância</Text>
                <Text style={[s.armHead, { width: 28 }]}>Bônus</Text>
              </View>
              {[0,1,2].map(i => (
                <View key={i} style={s.armRow}>
                  <View style={{ flex: 1, borderBottom: `0.5px solid ${C.borderLt}`, height: 14, marginRight: 4 }} />
                  <View style={{ width: 24, height: 14, border: `0.75px solid ${C.borderLt}`, marginRight: 4 }} />
                  <View style={{ width: 36, height: 14, border: `0.75px solid ${C.borderLt}`, marginRight: 4 }} />
                  <View style={{ width: 24, height: 14, border: `0.75px solid ${C.borderLt}` }} />
                </View>
              ))}
            </View>

            {/* Souvenir */}
            <SecBar label="Souvenir" />
            <View style={s.miniCard}>
              {souvenir.desc
                ? <>
                  <Text style={{ fontSize: 8, color: C.text, lineHeight: 1.4 }}>{souvenir.desc}</Text>
                  {souvenir.usadoNestaSessao && <Text style={{ fontSize: 6.5, color: C.red, marginTop: 2 }}>✓ Usado nesta sessão</Text>}
                </>
                : <>
                  <View style={s.fLine} /><View style={s.fLine} /><View style={s.fLine} />
                </>
              }
            </View>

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
                <Text style={{ fontSize: 7.5, color: C.text }}>{RECURSOS_LABEL[recursos] || `Nível ${recursos}`}</Text>
                <Text style={{ fontSize: 6, color: C.muted, marginTop: 1 }}>Capital: {capital}</Text>
              </View>
              <ValBox value={recursos} />
            </View>

            {/* Condições */}
            <SecBar label="Condições" />
            <View style={[s.miniCard, { marginBottom: 8 }]}>
              <Text style={s.condGroup}>Físico</Text>
              {COND_FIS.map((c, i) => <CondCircle key={i} label={c} checked={fisicas[i]} />)}
              <Text style={[s.condGroup, { marginTop: 6 }]}>Mental</Text>
              {COND_MEN.map((c, i) => <CondCircle key={i} label={c} checked={mentais[i]} />)}
            </View>

            {/* Perícias — agrupadas por atributo */}
            <SecBar label="Perícias" />
            <View style={[s.miniCard, { marginBottom: 8 }]}>
              {VAESEN_ATTRS.map((attr, ai) => (
                <View key={attr} style={{ marginBottom: ai < VAESEN_ATTRS.length-1 ? 4 : 0 }}>
                  <Text style={s.skillAttrLbl}>{attr}</Text>
                  {SKILLS_BY_ATTR[attr].map((skName, si) => {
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
              <Text style={{ fontSize: 7, color: C.muted }}>XP gasto: {char.xpSpent || 0}</Text>
              <View style={s.xpRow}>
                {Array.from({ length: 10 }).map((_, i) => (
                  <View key={i} style={[s.xpBox, i < (xp % 10) && s.xpFilled]} />
                ))}
              </View>
            </View>

          </View>

        </View>

        {/* ── Footer Ligalatica ──────────────────────────────────── */}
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
