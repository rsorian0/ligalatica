/**
 * FichaVaesenPDF.jsx — Template PDF para fichas Vaesen
 * Usa @react-pdf/renderer para gerar PDFs no browser (sem servidor).
 *
 * Uso:
 *   import { exportarFichaVaesen } from './FichaVaesenPDF'
 *   exportarFichaVaesen(char)  // dispara download do PDF
 */
import { Document, Page, View, Text, StyleSheet, pdf } from '@react-pdf/renderer'
import { VAESEN_ATTRS, VAESEN_SKILLS } from '../../constants/vaesen.js'
import { VAESEN_ARCHETYPES } from '../wizards/FichaWizardVaesen.jsx'

// ─── Paleta para impressão ──────────────────────────────────────────────────
const CLR = {
  bg:       '#FAFAF8',
  surface:  '#F0EDE6',
  border:   '#D4C9A8',
  gold:     '#B8860B',
  goldDark: '#8B6914',
  text:     '#1A1713',
  muted:    '#6B6050',
  light:    '#9A8F7A',
  teal:     '#1B4B4B',   // cor Vaesen
  red:      '#8B1A1A',
  green:    '#2C4A2E',
}

const RECURSOS_LABEL = ['','Miserável','Pobre','Humilde','Estável','Próspero','Abastado','Rico','Opulento']

// ─── Estilos ─────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page: {
    backgroundColor: CLR.bg,
    padding: 36,
    fontFamily: 'Helvetica',
    color: CLR.text,
    fontSize: 9,
  },
  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16, paddingBottom: 10, borderBottom: `2px solid ${CLR.teal}` },
  charName: { fontSize: 22, fontFamily: 'Helvetica-Bold', color: CLR.teal, lineHeight: 1.1 },
  charMeta: { fontSize: 9, color: CLR.muted, marginTop: 3 },
  badge: { backgroundColor: CLR.teal, color: '#FFF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, fontSize: 8, fontFamily: 'Helvetica-Bold', textAlign: 'center' },
  // Section
  section: { marginBottom: 12 },
  sectionTitle: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: CLR.teal, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 6, paddingBottom: 3, borderBottom: `1px solid ${CLR.border}` },
  // Grid
  row: { flexDirection: 'row', gap: 8 },
  col2: { flex: 1 },
  card: { backgroundColor: CLR.surface, borderRadius: 5, padding: 8, border: `1px solid ${CLR.border}`, marginBottom: 6 },
  // Attr
  attrCard: { flex: 1, backgroundColor: CLR.surface, border: `2px solid ${CLR.teal}`, borderRadius: 6, padding: 10, alignItems: 'center', marginRight: 6 },
  attrVal: { fontSize: 26, fontFamily: 'Helvetica-Bold', color: CLR.teal, lineHeight: 1 },
  attrLabel: { fontSize: 7, color: CLR.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 2 },
  // Skill
  skillRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2.5, borderBottom: `1px solid ${CLR.border}30` },
  skillName: { fontSize: 8, color: CLR.text, flex: 1 },
  skillAttr: { fontSize: 7, color: CLR.light, width: 40, textAlign: 'center' },
  skillVal: { fontSize: 10, fontFamily: 'Helvetica-Bold', color: CLR.teal, width: 16, textAlign: 'center' },
  pip: { width: 7, height: 7, borderRadius: 4, border: `1px solid ${CLR.teal}`, marginRight: 2 },
  pipFilled: { backgroundColor: CLR.teal },
  // Condições
  condBox: { width: 14, height: 14, border: `1.5px solid ${CLR.border}`, borderRadius: 3, marginRight: 5 },
  condBoxChecked: { backgroundColor: CLR.red, borderColor: CLR.red },
  condLabel: { fontSize: 8, color: CLR.text, marginRight: 12 },
  // Narr
  narLabel: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: CLR.muted, marginBottom: 3 },
  narText: { fontSize: 9, color: CLR.text, lineHeight: 1.5 },
  narEmpty: { fontSize: 9, color: CLR.light, fontFamily: 'Helvetica-Oblique' },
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

function NarField({ label, value }) {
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

function CondRow({ label, checked }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
      <View style={[s.condBox, checked && s.condBoxChecked]} />
      <Text style={s.condLabel}>{label}</Text>
    </View>
  )
}

// ─── Documento Vaesen ──────────────────────────────────────────────────────
const COND_FISICAS = ['Exausto', 'Machucado', 'Ferido', 'Com Risco de Morte']
const COND_MENTAIS = ['Com Medo', 'Perturbado', 'Abalado', 'À Beira do Abismo']

function FichaVaesenDoc({ char }) {
  const arch = VAESEN_ARCHETYPES.find(a => a.v === char.arquétipo) || VAESEN_ARCHETYPES[0]
  const skills = char.skills || VAESEN_SKILLS.map(n => ({ n, lvl: 0 }))
  const talents = char.talents || []
  const gear = char.gear || []
  // Suporta dois formatos de atributos:
  // • char.attrs       → objeto legado  { fisico: 3, precisao: 2, … } ou { Físico: 3, … }
  // • char.attributes  → array do wizard [{ k:"Físico", cur:3, max:4 }, …]
  const attrLookup = char.attrs
    ? char.attrs
    : char.attributes
      ? Object.fromEntries(char.attributes.map(a => [a.k, a.cur ?? 0]))
      : {}
  const fisicas = char.condicoesFisicas || [false, false, false, false]
  const mentais = char.condicoesMentais || [false, false, false, false]
  const souvenir = char.souvenir || {}
  const recursos = char.recursos || 2
  const capital = char.capital || 0
  const defeitos = char.defeitos || []
  const revelacoes = char.revelacoes || []
  const today = new Date().toLocaleDateString('pt-BR')

  return (
    <Document title={`Ficha Vaesen — ${char.char}`} author="Ligalatica">
      <Page size="A4" style={s.page}>

        {/* ── Header ─────────────────────────────────────────────── */}
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.charName}>{char.char || '—'}</Text>
            <Text style={s.charMeta}>
              {arch?.label || char.arquétipo || 'Arquétipo não definido'}
              {char.faixaEtaria ? `  ·  ${char.faixaEtaria}` : ''}
              {char.name ? `  ·  Jogador: ${char.name}` : ''}
            </Text>
            {char.camp && <Text style={[s.charMeta, { marginTop: 2 }]}>Campanha: {char.camp}</Text>}
          </View>
          <View style={{ width: 80, alignItems: 'flex-end' }}>
            <Text style={s.badge}>VAESEN</Text>
            <Text style={[s.charMeta, { marginTop: 6, textAlign: 'right' }]}>XP: {char.xp || 0}</Text>
          </View>
        </View>

        {/* ── Atributos ──────────────────────────────────────────── */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Atributos</Text>
          <View style={{ flexDirection: 'row' }}>
            {VAESEN_ATTRS.map((a, i) => {
              const attrMap = { 'Físico': 'fisico', 'Precisão': 'precisao', 'Lógica': 'logica', 'Empatia': 'empatia' }
              const val = attrLookup[attrMap[a]] ?? attrLookup[a] ?? 0
              return (
                <View key={a} style={[s.attrCard, i === VAESEN_ATTRS.length - 1 && { marginRight: 0 }]}>
                  <Text style={s.attrVal}>{val}</Text>
                  <Text style={s.attrLabel}>{a}</Text>
                </View>
              )
            })}
          </View>
        </View>

        <View style={s.row}>
          {/* ── Perícias ─────────────────────────────────────────── */}
          <View style={[s.section, s.col2]}>
            <Text style={s.sectionTitle}>Perícias</Text>
            <View style={s.card}>
              {skills.map((sk, i) => (
                <View key={i} style={s.skillRow}>
                  <Text style={s.skillName}>
                    {sk.n === arch?.skillKey ? '★ ' : ''}{sk.n}
                  </Text>
                  <Pips lvl={sk.lvl} max={sk.n === arch?.skillKey ? 3 : 2} />
                  <Text style={[s.skillVal, { marginLeft: 4 }]}>{sk.lvl}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* ── Direita: Condições + Estado ──────────────────────── */}
          <View style={[s.section, s.col2]}>
            {/* Condições Físicas */}
            <Text style={s.sectionTitle}>Condições Físicas</Text>
            <View style={[s.card, { marginBottom: 10 }]}>
              {COND_FISICAS.map((c, i) => (
                <CondRow key={i} label={c} checked={fisicas[i]} />
              ))}
            </View>

            {/* Condições Mentais */}
            <Text style={s.sectionTitle}>Condições Mentais</Text>
            <View style={[s.card, { marginBottom: 10 }]}>
              {COND_MENTAIS.map((c, i) => (
                <CondRow key={i} label={c} checked={mentais[i]} />
              ))}
            </View>

            {/* Recursos & Capital */}
            <Text style={s.sectionTitle}>Recursos & Capital</Text>
            <View style={[s.row, { marginBottom: 10 }]}>
              <View style={[s.card, { flex: 1, alignItems: 'center', marginBottom: 0 }]}>
                <Text style={{ fontSize: 18, fontFamily: 'Helvetica-Bold', color: CLR.teal }}>{recursos}</Text>
                <Text style={{ fontSize: 7, color: CLR.muted, textTransform: 'uppercase' }}>{RECURSOS_LABEL[recursos] || recursos}</Text>
              </View>
              <View style={[s.card, { flex: 1, alignItems: 'center', marginBottom: 0, marginLeft: 6 }]}>
                <Text style={{ fontSize: 18, fontFamily: 'Helvetica-Bold', color: CLR.goldDark || CLR.teal }}>{capital}</Text>
                <Text style={{ fontSize: 7, color: CLR.muted, textTransform: 'uppercase' }}>Capital</Text>
              </View>
            </View>

            {/* Souvenir */}
            <Text style={s.sectionTitle}>Souvenir</Text>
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

        {/* ── Talentos ─────────────────────────────────────────────── */}
        {talents.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Talentos do Arquétipo</Text>
            <View style={s.row}>
              {talents.map((t, i) => (
                <View key={i} style={[s.card, { flex: 1, marginBottom: 0, marginRight: i < talents.length - 1 ? 6 : 0 }]}>
                  <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', color: CLR.teal, marginBottom: 2 }}>{t.n}</Text>
                  {t.desc && <Text style={{ fontSize: 8, color: CLR.muted, lineHeight: 1.4 }}>{t.desc}</Text>}
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ── Defeitos & Revelações ─────────────────────────────── */}
        {(defeitos.length > 0 || revelacoes.length > 0) && (
          <View style={[s.section, s.row]}>
            {defeitos.length > 0 && (
              <View style={s.col2}>
                <Text style={s.sectionTitle}>Defeitos</Text>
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
                <Text style={s.sectionTitle}>Revelações</Text>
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

        {/* ── Equipamento ──────────────────────────────────────────── */}
        {gear.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Equipamento</Text>
            <View style={s.card}>
              {gear.map((g, i) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, borderBottom: `1px solid ${CLR.border}30` }}>
                  <Text style={{ fontSize: 8, flex: 1 }}>{g.n}</Text>
                  {g.w && <Text style={{ fontSize: 8, color: CLR.muted }}>Peso {g.w}</Text>}
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ── Narrativo ────────────────────────────────────────────── */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Personagem</Text>
          <View style={s.row}>
            <View style={s.col2}>
              <NarField label="Aparência" value={char.aparencia} />
              <NarField label="Motivação" value={char.motivacao} />
            </View>
            <View style={s.col2}>
              <NarField label="Trauma / Visão" value={char.trauma} />
              <NarField label="Biografia" value={char.bio} />
              <NarField label="Segredo Sombrio" value={char.segredoSombrio} />
            </View>
          </View>
        </View>

        {/* ── Footer ───────────────────────────────────────────────── */}
        <View style={s.footer} fixed>
          <Text style={s.footerText}>Ligalatica · ligalatica.com</Text>
          <Text style={s.footerText}>{char.char} · Gerado em {today}</Text>
        </View>
      </Page>
    </Document>
  )
}

// ─── Export function ────────────────────────────────────────────────────
export async function exportarFichaVaesen(char) {
  const blob = await pdf(<FichaVaesenDoc char={char} />).toBlob()
  const url = URL.createObjectURL(blob)
  const filename = `ficha-vaesen-${(char.char || 'personagem').toLowerCase().replace(/\s+/g, '-')}.pdf`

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
