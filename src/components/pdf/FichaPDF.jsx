/**
 * FichaPDF.jsx — Template PDF para fichas YZE (Year Zero Engine)
 * Design: header escuro com logo SVG convertida para PNG via Canvas,
 * atributos com barra dourada, perícias com pip dots.
 */
import { Document, Page, View, Text, Image, StyleSheet, pdf } from '@react-pdf/renderer'

// ─── Paleta ─────────────────────────────────────────────────────────────────
const CLR = {
  dark:    '#1C1810',
  bg:      '#F7F4EE',
  white:   '#FFFFFF',
  border:  '#D4C9A8',
  gold:    '#C9A84C',
  text:    '#1A1713',
  muted:   '#6B6050',
  light:   '#9A8A6A',
  parch:   '#E8D5A3',
  accent:  '#2C4A2E',
  red:     '#8B1A1A',
}

// ─── Estilos ─────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page:         { backgroundColor: CLR.bg, fontFamily: 'Helvetica', color: CLR.text, fontSize: 9 },
  // Header escuro — 2 linhas: (logo + badge) / (nome + meta + xp)
  header:       { backgroundColor: CLR.dark, paddingHorizontal: 24, paddingTop: 14, paddingBottom: 14 },
  headerRow1:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  headerRow2:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  logo3:        { height: 18, width: 108 },   // logo3.svg viewBox 886×148, aspect 5.98:1
  logoText:     { fontSize: 11, fontFamily: 'Helvetica-Bold', color: CLR.gold, letterSpacing: 2 },
  charName:     { fontSize: 22, fontFamily: 'Helvetica-Bold', color: CLR.parch, lineHeight: 1.1 },
  charMeta:     { fontSize: 8, color: CLR.light, marginTop: 3 },
  badge:        { color: CLR.gold, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 3, fontSize: 8, fontFamily: 'Helvetica-Bold', border: `1px solid ${CLR.gold}60` },
  xpText:       { fontSize: 8, color: CLR.light },
  // Body
  body:         { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 40 },
  // Seções
  section:      { marginBottom: 14 },
  sectionTitle: { fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: CLR.gold, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 7 },
  row:          { flexDirection: 'row', gap: 6 },
  col2:         { flex: 1 },
  card:         { backgroundColor: CLR.white, borderRadius: 5, padding: 8, border: `1px solid ${CLR.border}`, marginBottom: 6 },
  // Atributos
  attrCard:     { flex: 1, backgroundColor: CLR.white, border: `1px solid ${CLR.border}`, borderRadius: 5, padding: 8, alignItems: 'center' },
  attrHighlight:{ border: `1.5px solid ${CLR.gold}` },
  attrVal:      { fontSize: 26, fontFamily: 'Helvetica-Bold', color: CLR.text, lineHeight: 1 },
  attrBar:      { width: 22, height: 2, backgroundColor: CLR.gold, marginTop: 4, marginBottom: 3 },
  attrLabel:    { fontSize: 6, color: CLR.muted, textTransform: 'uppercase', letterSpacing: 0.7 },
  // Perícias
  skillRow:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3, borderBottom: `0.5px solid ${CLR.border}50` },
  skillName:    { fontSize: 8, color: CLR.text, flex: 1 },
  pip:          { width: 6, height: 6, borderRadius: 3, border: `1px solid ${CLR.gold}`, marginRight: 2 },
  pipFilled:    { backgroundColor: CLR.gold },
  // Status
  statusBox:    { flex: 1, border: `1px solid ${CLR.border}`, borderRadius: 5, padding: 8, alignItems: 'center' },
  statusVal:    { fontSize: 18, fontFamily: 'Helvetica-Bold', color: CLR.text },
  statusLabel:  { fontSize: 6, color: CLR.muted, textTransform: 'uppercase', letterSpacing: 0.7, marginTop: 2 },
  // Talentos / Equipamento
  talentCard:   { flex: 1, backgroundColor: CLR.white, border: `1px solid ${CLR.border}`, borderRadius: 5, padding: 8, marginBottom: 4 },
  talentName:   { fontSize: 8, fontFamily: 'Helvetica-Bold', color: CLR.accent, marginBottom: 2 },
  talentDesc:   { fontSize: 8, color: CLR.muted, lineHeight: 1.4 },
  gearRow:      { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, borderBottom: `0.5px solid ${CLR.border}50` },
  gearName:     { fontSize: 8, flex: 1 },
  gearMeta:     { fontSize: 8, color: CLR.muted },
  // Narrativo
  narLabel:     { fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: CLR.muted, marginBottom: 3 },
  narText:      { fontSize: 8.5, color: CLR.text, lineHeight: 1.5 },
  narEmpty:     { fontSize: 8.5, color: CLR.light, fontFamily: 'Helvetica-Oblique' },
  // Footer escuro
  footer:       { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: CLR.dark, paddingHorizontal: 24, paddingVertical: 7, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo1:        { height: 14, width: 18 },    // logo1.svg viewBox 831×653, aspect 1.27:1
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
    svgToPng('logo3.svg', 540, 90),   // viewBox 886×148 → aspect 5.98:1
    svgToPng('logo1.svg', 100, 79),   // viewBox 831×653 → aspect 1.27:1
  ])
  return { logo3, logo1 }
}

// ─── Documento YZE ───────────────────────────────────────────────────────────
function FichaYZEDoc({ char, logo3, logo1 }) {
  const skills  = char.skills  || []
  const gear    = char.gear    || []
  const talents = char.talents || []
  // Suporta legado (objeto) e wizard (array)
  const attrs = char.attrs
    ? char.attrs
    : char.attributes
      ? Object.fromEntries(char.attributes.map(a => [a.k, a.cur ?? 0]))
      : { Força: 0, Agilidade: 0, Perspicácia: 0, Empatia: 0 }
  const attrKeys   = Object.keys(attrs)
  const maxAttrVal = Math.max(...attrKeys.map(k => attrs[k] || 0))
  const today = new Date().toLocaleDateString('pt-BR')

  return (
    <Document title={`Ficha — ${char.char}`} author="Ligalatica">
      <Page size="A4" style={s.page}>

        {/* ── Header escuro ──────────────────────────────────────── */}
        <View style={s.header}>
          {/* Linha 1: logo3 + badge */}
          <View style={s.headerRow1}>
            {logo3
              ? <Image src={logo3} style={s.logo3} />
              : <Text style={s.logoText}>LIGALATICA</Text>
            }
            <Text style={s.badge}>{char.sistema?.toUpperCase() || 'YZE'}</Text>
          </View>
          {/* Linha 2: nome + meta / XP */}
          <View style={s.headerRow2}>
            <View style={{ flex: 1 }}>
              <Text style={s.charName}>{char.char || '—'}</Text>
              <Text style={s.charMeta}>
                {[char.role, char.concept].filter(Boolean).join(' · ')}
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
              {attrKeys.map((a) => {
                const isTop = attrs[a] === maxAttrVal && maxAttrVal > 0
                return (
                  <View key={a} style={[s.attrCard, isTop && s.attrHighlight]}>
                    <Text style={s.attrVal}>{attrs[a] || 0}</Text>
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
                {skills.length > 0
                  ? skills.map((sk, i) => (
                    <View key={i} style={s.skillRow}>
                      <Text style={s.skillName}>{sk.n}</Text>
                      <Pips lvl={sk.lvl} max={3} />
                    </View>
                  ))
                  : <Text style={s.narEmpty}>Nenhuma perícia.</Text>
                }
              </View>
            </View>

            {/* Estado + Especialidades */}
            <View style={[s.section, s.col2]}>
              <Text style={s.sectionTitle}>● Estado</Text>
              <View style={[s.row, { marginBottom: 12 }]}>
                <View style={s.statusBox}>
                  <Text style={s.statusVal}>{char.broken ? 'SIM' : 'NÃO'}</Text>
                  <Text style={s.statusLabel}>Quebrado</Text>
                </View>
                <View style={[s.statusBox, { marginLeft: 6 }]}>
                  <Text style={s.statusVal}>{char.willpower || 0}</Text>
                  <Text style={s.statusLabel}>Força de Vontade</Text>
                </View>
              </View>

              {talents.length > 0 && (
                <>
                  <Text style={s.sectionTitle}>● Especialidades</Text>
                  {talents.map((t, i) => (
                    <View key={i} style={s.talentCard}>
                      <Text style={s.talentName}>{t.n}</Text>
                      {t.desc && <Text style={s.talentDesc}>{t.desc}</Text>}
                    </View>
                  ))}
                </>
              )}

              {char.armor?.name && (
                <>
                  <Text style={[s.sectionTitle, { marginTop: 6 }]}>● Armadura</Text>
                  <View style={s.card}>
                    <Text style={{ fontSize: 9, fontFamily: 'Helvetica-Bold', color: CLR.text }}>{char.armor.name}</Text>
                    <Text style={{ fontSize: 8, color: CLR.muted, marginTop: 2 }}>
                      RA {char.armor.rating || 0} · Degradação {char.armor.degraded || 0}/3
                      {char.armor.worn ? '  ·  Vestida' : ''}
                    </Text>
                  </View>
                </>
              )}
            </View>
          </View>

          {/* Equipamento */}
          {gear.length > 0 && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>● Equipamento</Text>
              <View style={s.card}>
                {gear.map((g, i) => (
                  <View key={i} style={s.gearRow}>
                    <Text style={s.gearName}>{g.n}</Text>
                    <Text style={s.gearMeta}>
                      {g.bonus ? `Bônus ${g.bonus}` : ''}
                      {g.bonus && g.w ? '  ·  ' : ''}
                      {g.w ? `Peso ${g.w}` : ''}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Narrativo */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>● Personagem</Text>
            <View style={s.row}>
              <View style={s.col2}>
                <NarField label="Aparência"       value={char.aparencia} />
                <NarField label="Biografia"        value={char.bio} />
              </View>
              <View style={s.col2}>
                <NarField label="Orgulho"          value={char.pride} />
                <NarField label="Fraqueza"         value={char.weakness} />
                <NarField label="Grande Sonho"     value={char.dream} />
                <NarField label="Segredo Sombrio"  value={char.darkSecret} />
                {char.buddy && <NarField label="Parceiro" value={char.buddy} />}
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
