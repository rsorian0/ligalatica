/**
 * FichaVaesenPDF.jsx — Template PDF para fichas Vaesen
 * Design: header escuro com logo SVG convertida para PNG via Canvas,
 * atributos com barra teal, perícias com pip dots.
 */
import { Document, Page, View, Text, Image, StyleSheet, pdf } from '@react-pdf/renderer'
import { VAESEN_ATTRS, VAESEN_SKILLS } from '../../constants/vaesen.js'
import { VAESEN_ARCHETYPES } from '../wizards/FichaWizardVaesen.jsx'

// ─── Paleta ─────────────────────────────────────────────────────────────────
const CLR = {
  dark:    '#0D1C1C',   // header/footer escuro tom teal
  bg:      '#F7F4EE',
  white:   '#FFFFFF',
  border:  '#C8D4D4',
  teal:    '#1B4B4B',
  tealMid: '#2A6B6B',
  gold:    '#C9A84C',
  text:    '#1A1713',
  muted:   '#5A6B6B',
  light:   '#8A9B9B',
  parch:   '#D4E8E0',   // nome no header (mint claro)
  red:     '#8B1A1A',
  green:   '#2C4A2E',
}

const RECURSOS_LABEL = ['','Miserável','Pobre','Humilde','Estável','Próspero','Abastado','Rico','Opulento']

// ─── Estilos ─────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page:         { backgroundColor: CLR.bg, fontFamily: 'Helvetica', color: CLR.text, fontSize: 9 },
  header:       { backgroundColor: CLR.dark, paddingHorizontal: 24, paddingTop: 14, paddingBottom: 14 },
  headerRow1:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  headerRow2:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  logo3:        { height: 18, width: 108 },
  logoText:     { fontSize: 11, fontFamily: 'Helvetica-Bold', color: CLR.gold, letterSpacing: 2 },
  charName:     { fontSize: 22, fontFamily: 'Helvetica-Bold', color: CLR.parch, lineHeight: 1.1 },
  charMeta:     { fontSize: 8, color: CLR.light, marginTop: 3 },
  badge:        { color: CLR.gold, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 3, fontSize: 8, fontFamily: 'Helvetica-Bold', border: `1px solid ${CLR.gold}60` },
  xpText:       { fontSize: 8, color: CLR.light },
  body:         { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 40 },
  section:      { marginBottom: 14 },
  sectionTitle: { fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: CLR.teal, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 7 },
  row:          { flexDirection: 'row', gap: 6 },
  col2:         { flex: 1 },
  card:         { backgroundColor: CLR.white, borderRadius: 5, padding: 8, border: `1px solid ${CLR.border}`, marginBottom: 6 },
  attrCard:     { flex: 1, backgroundColor: CLR.white, border: `1px solid ${CLR.border}`, borderRadius: 5, padding: 8, alignItems: 'center' },
  attrHighlight:{ border: `1.5px solid ${CLR.tealMid}` },
  attrVal:      { fontSize: 26, fontFamily: 'Helvetica-Bold', color: CLR.text, lineHeight: 1 },
  attrBar:      { width: 22, height: 2, backgroundColor: CLR.teal, marginTop: 4, marginBottom: 3 },
  attrLabel:    { fontSize: 6, color: CLR.muted, textTransform: 'uppercase', letterSpacing: 0.7 },
  skillRow:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3, borderBottom: `0.5px solid ${CLR.border}80` },
  skillName:    { fontSize: 8, color: CLR.text, flex: 1 },
  pip:          { width: 6, height: 6, borderRadius: 3, border: `1px solid ${CLR.teal}`, marginRight: 2 },
  pipFilled:    { backgroundColor: CLR.teal },
  condBox:        { width: 12, height: 12, border: `1.5px solid ${CLR.border}`, borderRadius: 2, marginRight: 5 },
  condBoxChecked: { backgroundColor: CLR.red, borderColor: CLR.red },
  condLabel:      { fontSize: 8, color: CLR.text },
  narLabel:     { fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: CLR.muted, marginBottom: 3 },
  narText:      { fontSize: 8.5, color: CLR.text, lineHeight: 1.5 },
  narEmpty:     { fontSize: 8.5, color: CLR.light, fontFamily: 'Helvetica-Oblique' },
  footer:       { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: CLR.dark, paddingHorizontal: 24, paddingVertical: 7, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo1:        { height: 14, width: 18 },
  footerText:   { fontSize: 7, color: CLR.light },
})

// ─── Helpers ─────────────────────────────────────────────────────────────────
function Pips({ lvl = 0, max = 3 }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {Array.from({ length: max }).map((_, i) => (
        <View key={i} style={[s.pip, i < lvl && s.pipFilled]} />
      ))}
    </View>
  )
}

function NarField({ label, value }) {
  return (
    <View style={{ marginBottom: 8 }}>
      <Text style={s.narLabel}>{label.toUpperCase()}</Text>
      {value ? <Text style={s.narText}>{value}</Text> : <Text style={s.narEmpty}>—</Text>}
    </View>
  )
}

function CondRow({ label, checked }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
      <View style={[s.condBox, checked && s.condBoxChecked]} />
      <Text style={s.condLabel}>{label}</Text>
    </View>
  )
}

// ─── Converter SVG → PNG via Canvas ─────────────────────────────────────────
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
    svgToPng('logo3.svg', 540, 90),
    svgToPng('logo1.svg', 100, 79),
  ])
  return { logo3, logo1 }
}

// ─── Documento Vaesen ─────────────────────────────────────────────────────────
const COND_FISICAS = ['Exausto', 'Machucado', 'Ferido', 'Com Risco de Morte']
const COND_MENTAIS = ['Com Medo', 'Perturbado', 'Abalado', 'À Beira do Abismo']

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
  const recursos   = char.recursos || 2
  const capital    = char.capital  || 0
  const attrLookup = char.attrs
    ? char.attrs
    : char.attributes
      ? Object.fromEntries(char.attributes.map(a => [a.k, a.cur ?? 0]))
      : {}
  const attrMap    = { 'Físico': 'fisico', 'Precisão': 'precisao', 'Lógica': 'logica', 'Empatia': 'empatia' }
  const attrVals   = VAESEN_ATTRS.map(a => attrLookup[attrMap[a]] ?? attrLookup[a] ?? 0)
  const maxAttrVal = Math.max(...attrVals)
  const today      = new Date().toLocaleDateString('pt-BR')

  return (
    <Document title={`Ficha Vaesen — ${char.char}`} author="Ligalatica">
      <Page size="A4" style={s.page}>

        {/* ── Header escuro ──────────────────────────────────────── */}
        <View style={s.header}>
          {/* Linha 1: logo3 + badge */}
          <View style={s.headerRow1}>
            {logo3
              ? <Image src={logo3} style={s.logo3} />
              : <Text style={s.logoText}>LIGALATICA</Text>
            }
            <Text style={s.badge}>VAESEN</Text>
          </View>
          {/* Linha 2: nome + meta / XP */}
          <View style={s.headerRow2}>
            <View style={{ flex: 1 }}>
              <Text style={s.charName}>{char.char || '—'}</Text>
              <Text style={s.charMeta}>
                {arch?.label || char.arquétipo || 'Arquétipo não definido'}
                {char.faixaEtaria ? `  ·  ${char.faixaEtaria}` : ''}
                {char.name ? `  ·  Jogador: ${char.name}` : ''}
              </Text>
              {char.camp && <Text style={s.charMeta}>Campanha: {char.camp}</Text>}
            </View>
            <Text style={s.xpText}>XP: {char.xp || 0}</Text>
          </View>
        </View>

        {/* ── Body ───────────────────────────────────────────────── */}
        <View style={s.body}>

          {/* Atributos */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>● Atributos</Text>
            <View style={s.row}>
              {VAESEN_ATTRS.map((a, i) => {
                const val   = attrVals[i]
                const isTop = val === maxAttrVal && maxAttrVal > 0
                return (
                  <View key={a} style={[s.attrCard, isTop && s.attrHighlight]}>
                    <Text style={s.attrVal}>{val}</Text>
                    <View style={s.attrBar} />
                    <Text style={s.attrLabel}>{a}</Text>
                  </View>
                )
              })}
            </View>
          </View>

          <View style={s.row}>
            {/* Perícias */}
            <View style={[s.section, s.col2]}>
              <Text style={s.sectionTitle}>● Perícias</Text>
              <View style={s.card}>
                {skills.map((sk, i) => (
                  <View key={i} style={s.skillRow}>
                    <Text style={s.skillName}>
                      {sk.n === arch?.skillKey ? '★ ' : ''}{sk.n}
                    </Text>
                    <Pips lvl={sk.lvl} max={sk.n === arch?.skillKey ? 3 : 2} />
                  </View>
                ))}
              </View>

              {talents.length > 0 && (
                <>
                  <Text style={s.sectionTitle}>● Talentos</Text>
                  {talents.map((t, i) => (
                    <View key={i} style={[s.card, { marginBottom: 4 }]}>
                      <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', color: CLR.teal, marginBottom: 2 }}>{t.n}</Text>
                      {t.desc && <Text style={{ fontSize: 8, color: CLR.muted, lineHeight: 1.4 }}>{t.desc}</Text>}
                    </View>
                  ))}
                </>
              )}

              {gear.length > 0 && (
                <>
                  <Text style={s.sectionTitle}>● Equipamento</Text>
                  <View style={s.card}>
                    {gear.map((g, i) => (
                      <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, borderBottom: `0.5px solid ${CLR.border}80` }}>
                        <Text style={{ fontSize: 8, flex: 1 }}>{g.n}</Text>
                        {g.w && <Text style={{ fontSize: 8, color: CLR.muted }}>Peso {g.w}</Text>}
                      </View>
                    ))}
                  </View>
                </>
              )}
            </View>

            {/* Direita: Condições, Recursos, Souvenir */}
            <View style={[s.section, s.col2]}>
              <Text style={s.sectionTitle}>● Condições Físicas</Text>
              <View style={[s.card, { marginBottom: 10 }]}>
                {COND_FISICAS.map((c, i) => <CondRow key={i} label={c} checked={fisicas[i]} />)}
              </View>

              <Text style={s.sectionTitle}>● Condições Mentais</Text>
              <View style={[s.card, { marginBottom: 10 }]}>
                {COND_MENTAIS.map((c, i) => <CondRow key={i} label={c} checked={mentais[i]} />)}
              </View>

              <Text style={s.sectionTitle}>● Recursos & Capital</Text>
              <View style={[s.row, { marginBottom: 10 }]}>
                <View style={{ flex: 1, border: `1px solid ${CLR.border}`, borderRadius: 5, padding: 8, alignItems: 'center' }}>
                  <Text style={{ fontSize: 18, fontFamily: 'Helvetica-Bold', color: CLR.teal }}>{recursos}</Text>
                  <Text style={{ fontSize: 6, color: CLR.muted, textTransform: 'uppercase', marginTop: 2 }}>{RECURSOS_LABEL[recursos] || recursos}</Text>
                </View>
                <View style={{ flex: 1, border: `1px solid ${CLR.border}`, borderRadius: 5, padding: 8, alignItems: 'center', marginLeft: 6 }}>
                  <Text style={{ fontSize: 18, fontFamily: 'Helvetica-Bold', color: CLR.teal }}>{capital}</Text>
                  <Text style={{ fontSize: 6, color: CLR.muted, textTransform: 'uppercase', marginTop: 2 }}>Capital</Text>
                </View>
              </View>

              <Text style={s.sectionTitle}>● Souvenir</Text>
              <View style={s.card}>
                {souvenir.desc
                  ? <>
                    <Text style={{ fontSize: 9, color: CLR.text, lineHeight: 1.5 }}>{souvenir.desc}</Text>
                    {souvenir.usadoNestaSessao && <Text style={{ fontSize: 7, color: CLR.red, marginTop: 3 }}>✓ Usado nesta sessão</Text>}
                  </>
                  : <Text style={s.narEmpty}>Não definido.</Text>
                }
              </View>
            </View>
          </View>

          {/* Defeitos & Revelações */}
          {(defeitos.length > 0 || revelacoes.length > 0) && (
            <View style={[s.section, s.row]}>
              {defeitos.length > 0 && (
                <View style={s.col2}>
                  <Text style={s.sectionTitle}>● Defeitos</Text>
                  {defeitos.map((d, i) => (
                    <View key={i} style={[s.card, { marginBottom: 4 }]}>
                      <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', color: CLR.red }}>{d.n}</Text>
                      {d.desc && <Text style={{ fontSize: 8, color: CLR.muted, marginTop: 2, lineHeight: 1.4 }}>{d.desc}</Text>}
                    </View>
                  ))}
                </View>
              )}
              {revelacoes.length > 0 && (
                <View style={s.col2}>
                  <Text style={s.sectionTitle}>● Revelações</Text>
                  {revelacoes.map((r, i) => (
                    <View key={i} style={[s.card, { marginBottom: 4 }]}>
                      <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', color: CLR.green }}>{r.n}</Text>
                      {r.desc && <Text style={{ fontSize: 8, color: CLR.muted, marginTop: 2, lineHeight: 1.4 }}>{r.desc}</Text>}
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Narrativo */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>● Personagem</Text>
            <View style={s.row}>
              <View style={s.col2}>
                <NarField label="Aparência"     value={char.aparencia} />
                <NarField label="Motivação"      value={char.motivacao} />
              </View>
              <View style={s.col2}>
                <NarField label="Trauma / Visão" value={char.trauma} />
                <NarField label="Biografia"       value={char.bio} />
                <NarField label="Segredo Sombrio" value={char.segredoSombrio} />
              </View>
            </View>
          </View>

        </View>

        {/* ── Footer escuro ──────────────────────────────────────── */}
        <View style={s.footer} fixed>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {logo1 && <Image src={logo1} style={s.logo1} />}
            <Text style={s.footerText}>ligalatica.com.br</Text>
          </View>
          <Text style={s.footerText}>{char.char} · {today}</Text>
        </View>

      </Page>
    </Document>
  )
}

// ─── Export ──────────────────────────────────────────────────────────────────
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
