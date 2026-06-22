/**
 * FichaPDF.jsx — Template PDF para fichas YZE (Year Zero Engine)
 * Usa @react-pdf/renderer para gerar PDFs no browser (sem servidor).
 *
 * Uso:
 *   import { exportarFichaYZE } from './FichaPDF'
 *   exportarFichaYZE(char)  // dispara download do PDF
 */
import { Document, Page, View, Text, StyleSheet, pdf } from '@react-pdf/renderer'

// ─── Paleta de cores para impressão ────────────────────────────────────────
const CLR = {
  bg:       '#FAFAF8',
  surface:  '#F0EDE6',
  border:   '#D4C9A8',
  gold:     '#B8860B',
  goldDark: '#8B6914',
  text:     '#1A1713',
  muted:    '#6B6050',
  light:    '#9A8F7A',
  accent:   '#2C4A2E',   // verde floresta
  red:      '#8B1A1A',
}

// ─── Estilos ────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page: {
    backgroundColor: CLR.bg,
    padding: 36,
    fontFamily: 'Helvetica',
    color: CLR.text,
    fontSize: 9,
  },
  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16, paddingBottom: 10, borderBottom: `2px solid ${CLR.gold}` },
  headerLeft: { flex: 1 },
  headerRight: { width: 80, alignItems: 'flex-end' },
  charName: { fontSize: 22, fontFamily: 'Helvetica-Bold', color: CLR.goldDark, lineHeight: 1.1 },
  charMeta: { fontSize: 9, color: CLR.muted, marginTop: 3 },
  badge: { backgroundColor: CLR.goldDark, color: '#FFF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, fontSize: 8, fontFamily: 'Helvetica-Bold' },
  // Section
  section: { marginBottom: 14 },
  sectionTitle: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: CLR.gold, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 6, paddingBottom: 3, borderBottom: `1px solid ${CLR.border}` },
  // Cards grid
  row: { flexDirection: 'row', gap: 8 },
  col2: { flex: 1 },
  col3: { flex: 1 },
  card: { backgroundColor: CLR.surface, borderRadius: 5, padding: 8, border: `1px solid ${CLR.border}`, marginBottom: 6 },
  // Attr card
  attrCard: { flex: 1, backgroundColor: CLR.surface, border: `2px solid ${CLR.gold}`, borderRadius: 6, padding: 10, alignItems: 'center', marginRight: 6 },
  attrVal: { fontSize: 26, fontFamily: 'Helvetica-Bold', color: CLR.goldDark, lineHeight: 1 },
  attrLabel: { fontSize: 7, color: CLR.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 2 },
  // Skill
  skillRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3, borderBottom: `1px solid ${CLR.border}30` },
  skillName: { fontSize: 8, color: CLR.text, flex: 1 },
  skillVal: { fontSize: 10, fontFamily: 'Helvetica-Bold', color: CLR.accent, width: 16, textAlign: 'center' },
  pip: { width: 7, height: 7, borderRadius: 4, border: `1px solid ${CLR.gold}`, marginRight: 2 },
  pipFilled: { backgroundColor: CLR.gold },
  // Status
  statusBox: { flex: 1, border: `1.5px solid ${CLR.border}`, borderRadius: 5, padding: 8, alignItems: 'center' },
  statusVal: { fontSize: 20, fontFamily: 'Helvetica-Bold', color: CLR.goldDark },
  statusLabel: { fontSize: 7, color: CLR.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  // Narrativo
  narLabel: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: CLR.muted, marginBottom: 3 },
  narText: { fontSize: 9, color: CLR.text, lineHeight: 1.5 },
  narEmpty: { fontSize: 9, color: CLR.light, fontFamily: 'Helvetica-Oblique', lineHeight: 1.5 },
  // Gear
  gearRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, borderBottom: `1px solid ${CLR.border}30` },
  gearName: { fontSize: 8, flex: 1 },
  gearMeta: { fontSize: 8, color: CLR.muted, width: 50, textAlign: 'right' },
  // Footer
  footer: { position: 'absolute', bottom: 24, left: 36, right: 36, flexDirection: 'row', justifyContent: 'space-between', borderTop: `1px solid ${CLR.border}`, paddingTop: 6 },
  footerText: { fontSize: 7, color: CLR.light },
})

// ─── Helpers ──────────────────────────────────────────────────────────────
function Pips({ lvl = 0, max = 3 }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {Array.from({ length: max }).map((_, i) => (
        <View key={i} style={[s.pip, i < lvl && s.pipFilled]} />
      ))}
    </View>
  )
}

function NarField({ label, value, multiline }) {
  return (
    <View style={{ marginBottom: 8 }}>
      <Text style={s.narLabel}>{label.toUpperCase()}</Text>
      {value
        ? <Text style={s.narText}>{value}</Text>
        : <Text style={s.narEmpty}>—</Text>
      }
    </View>
  )
}

// ─── Documento YZE ──────────────────────────────────────────────────────
function FichaYZEDoc({ char }) {
  const skills = (char.skills || []).filter(sk => sk.lvl > 0 || true)
  const gear = char.gear || []
  const talents = char.talents || []
  // Suporta dois formatos:
  // • char.attrs       → objeto legado  { Força: 3, Agilidade: 2, … }
  // • char.attributes  → array do wizard [{ k:"Força", cur:3, max:5 }, …]
  const attrs = char.attrs
    ? char.attrs
    : char.attributes
      ? Object.fromEntries(char.attributes.map(a => [a.k, a.cur ?? 0]))
      : { Força: 0, Agilidade: 0, Perspicácia: 0, Empatia: 0 }
  const attrKeys = Object.keys(attrs)
  const today = new Date().toLocaleDateString('pt-BR')

  return (
    <Document title={`Ficha — ${char.char}`} author="Ligalatica">
      <Page size="A4" style={s.page}>

        {/* ── Header ─────────────────────────────────────────────── */}
        <View style={s.header}>
          <View style={s.headerLeft}>
            <Text style={s.charName}>{char.char || '—'}</Text>
            <Text style={s.charMeta}>
              {[char.role, char.concept].filter(Boolean).join(' · ')}
              {char.name ? `  ·  Jogador: ${char.name}` : ''}
            </Text>
            {char.camp && <Text style={[s.charMeta, { marginTop: 2 }]}>Campanha: {char.camp}</Text>}
          </View>
          <View style={s.headerRight}>
            <Text style={s.badge}>{char.sistema?.toUpperCase() || 'YZE'}</Text>
            <Text style={[s.charMeta, { marginTop: 6, textAlign: 'right' }]}>XP: {char.xp || 0}</Text>
          </View>
        </View>

        {/* ── Atributos ──────────────────────────────────────────── */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Atributos</Text>
          <View style={{ flexDirection: 'row' }}>
            {attrKeys.map((a, i) => (
              <View key={a} style={[s.attrCard, i === attrKeys.length - 1 && { marginRight: 0 }]}>
                <Text style={s.attrVal}>{attrs[a] || 0}</Text>
                <Text style={s.attrLabel}>{a}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={s.row}>
          {/* ── Perícias ─────────────────────────────────────────── */}
          <View style={[s.section, s.col2]}>
            <Text style={s.sectionTitle}>Perícias</Text>
            <View style={s.card}>
              {skills.length > 0
                ? skills.map((sk, i) => (
                  <View key={i} style={s.skillRow}>
                    <Text style={s.skillName}>{sk.n}</Text>
                    <Pips lvl={sk.lvl} max={3} />
                    <Text style={[s.skillVal, { marginLeft: 6 }]}>{sk.lvl}</Text>
                  </View>
                ))
                : <Text style={s.narEmpty}>Nenhuma perícia.</Text>
              }
            </View>
          </View>

          {/* ── Direita: Status + Especialidades + Equipamento ──── */}
          <View style={[s.section, s.col2]}>
            {/* Estado */}
            <Text style={s.sectionTitle}>Estado</Text>
            <View style={[s.row, { marginBottom: 10 }]}>
              <View style={s.statusBox}>
                <Text style={s.statusVal}>{char.broken ? 'SIM' : 'NÃO'}</Text>
                <Text style={s.statusLabel}>Quebrado</Text>
              </View>
              <View style={[s.statusBox, { marginLeft: 8 }]}>
                <Text style={s.statusVal}>{char.willpower || 0}</Text>
                <Text style={s.statusLabel}>Força de Vontade</Text>
              </View>
            </View>

            {/* Especialidades */}
            <Text style={s.sectionTitle}>Especialidades</Text>
            {talents.length > 0
              ? talents.map((t, i) => (
                <View key={i} style={[s.card, { marginBottom: 4 }]}>
                  <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', color: CLR.accent, marginBottom: 2 }}>{t.n}</Text>
                  {t.desc && <Text style={{ fontSize: 8, color: CLR.muted, lineHeight: 1.4 }}>{t.desc}</Text>}
                </View>
              ))
              : <Text style={[s.narEmpty, { marginBottom: 8 }]}>Nenhuma especialidade.</Text>
            }

            {/* Armadura */}
            {char.armor?.name && (
              <>
                <Text style={[s.sectionTitle, { marginTop: 6 }]}>Armadura</Text>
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

        {/* ── Equipamento ────────────────────────────────────────── */}
        {gear.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Equipamento</Text>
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

        {/* ── Narrativo ──────────────────────────────────────────── */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Personagem</Text>
          <View style={s.row}>
            <View style={s.col2}>
              <NarField label="Aparência" value={char.aparencia} />
              <NarField label="Biografia" value={char.bio} />
            </View>
            <View style={s.col2}>
              <NarField label="Orgulho" value={char.pride} />
              <NarField label="Fraqueza" value={char.weakness} />
              <NarField label="Grande Sonho" value={char.dream} />
              {char.buddy && <NarField label="Parceiro (Buddy)" value={char.buddy} />}
              <NarField label="Segredo Sombrio" value={char.darkSecret} />
            </View>
          </View>
        </View>

        {/* ── Footer ─────────────────────────────────────────────── */}
        <View style={s.footer} fixed>
          <Text style={s.footerText}>Ligalatica · ligalatica.com</Text>
          <Text style={s.footerText}>{char.char} · Gerado em {today}</Text>
        </View>
      </Page>
    </Document>
  )
}

// ─── Export function ──────────────────────────────────────────────────────
export async function exportarFichaYZE(char) {
  const blob = await pdf(<FichaYZEDoc char={char} />).toBlob()
  const url = URL.createObjectURL(blob)
  const filename = `ficha-${(char.char || 'personagem').toLowerCase().replace(/\s+/g, '-')}.pdf`

  // iOS Safari: download attribute em blob: URL não funciona — abre numa nova aba
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream
  if (isIOS) {
    window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    return
  }

  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // Aguarda o browser iniciar o download antes de revogar o URL
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
