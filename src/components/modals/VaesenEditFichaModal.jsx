import { useState } from 'react'
import { C, S } from '../../constants/theme.js'
import { Overlay } from '../ui/Overlay.jsx'

/**
 * Modal de edição rápida de ficha VAESEN para o próprio jogador.
 * Exibido quando modal === 'editFicha' e char.sistema === 'vaesen'.
 *
 * Props:
 *   char     - Player object com atributos e perícias atuais
 *   setModal - setter do estado modal do App
 *   onSave   - callback(data) chamado ao salvar — App persiste via updChar + upsertFicha
 */
export function VaesenEditFichaModal({ char, setModal, onSave }) {
  const [d, setD] = useState({
    char:          char?.char          || '',
    aparencia:     char?.aparencia     || '',
    motivação:     char?.motivação     || '',
    trauma:        char?.trauma        || '',
    segredoSombrio:char?.segredoSombrio|| '',
    attributes:    (char?.attributes   || []).map(a => ({ ...a })),
    skills:        (char?.skills       || []).map(s => ({ ...s })),
  })

  const setAttr  = (i, fn) => setD(x => {
    const a = x.attributes.map(a => ({ ...a }))
    a[i] = fn(a[i])
    return { ...x, attributes: a }
  })

  const setSkill = (i, fn) => setD(x => {
    const s = x.skills.map(s => ({ ...s }))
    s[i] = fn(s[i])
    return { ...x, skills: s }
  })

  return (
    <Overlay onClose={() => setModal(null)}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,.08)' }}>
        <span style={{ fontWeight: 700, color: C.parch, fontSize: 15 }}>Editar ficha VAESEN</span>
        <button onClick={() => setModal(null)} style={{ background: 'none', border: 'none', color: `${C.parch}40`, cursor: 'pointer', fontSize: 20 }}>×</button>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Campos de texto */}
        {[
          ['char',          'Nome do personagem'],
          ['aparencia',     'Aparência'],
          ['motivação',     'Motivação'],
          ['trauma',        'Trauma / Visão'],
          ['segredoSombrio','Segredo Sombrio'],
        ].map(([k, l]) => (
          <div key={k}>
            <label style={S.label}>{l}</label>
            {k === 'char'
              ? <input    value={d[k]} onChange={e => setD(x => ({ ...x, [k]: e.target.value }))} style={S.input} />
              : <textarea value={d[k]} onChange={e => setD(x => ({ ...x, [k]: e.target.value }))} style={{ ...S.textarea, minHeight: 56 }} />
            }
          </div>
        ))}

        {/* Atributos */}
        {d.attributes.length > 0 && <>
          <p style={S.label}>Atributos</p>
          {d.attributes.map((a, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span style={{ flex: 1, fontSize: 13, color: C.parch }}>{a.k}</span>
              <button onClick={() => setAttr(i, a => ({ ...a, cur: Math.max(1, a.cur - 1) }))} style={{ ...S.btnGhost, padding: '2px 8px' }}>−</button>
              <span style={{ minWidth: 20, textAlign: 'center', fontSize: 14, fontWeight: 700, color: C.parch }}>{a.cur}/{a.max}</span>
              <button onClick={() => setAttr(i, a => ({ ...a, cur: Math.min(a.max, a.cur + 1) }))} style={{ ...S.btnGhost, padding: '2px 8px' }}>+</button>
              <button onClick={() => setAttr(i, a => ({ ...a, max: Math.max(a.cur, a.max - 1) }))} style={{ ...S.btnGhost, padding: '2px 8px', fontSize: 10, color: C.amber }}>max−</button>
              <button onClick={() => setAttr(i, a => ({ ...a, max: Math.min(5, a.max + 1) }))} style={{ ...S.btnGhost, padding: '2px 8px', fontSize: 10, color: C.amber }}>max+</button>
            </div>
          ))}
        </>}

        {/* Perícias */}
        {d.skills.length > 0 && <>
          <p style={S.label}>Perícias</p>
          {d.skills.map((s, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span style={{ flex: 1, fontSize: 12, color: `${C.parch}80` }}>{s.n}</span>
              <button onClick={() => setSkill(i, s => ({ ...s, lvl: Math.max(0, s.lvl - 1) }))} style={{ ...S.btnGhost, padding: '2px 8px' }}>−</button>
              <span style={{ minWidth: 16, textAlign: 'center', fontSize: 13, fontWeight: 700, color: C.parch }}>{s.lvl}</span>
              <button onClick={() => setSkill(i, s => ({ ...s, lvl: Math.min(3, s.lvl + 1) }))} style={{ ...S.btnGhost, padding: '2px 8px' }}>+</button>
            </div>
          ))}
        </>}
      </div>

      {/* Footer */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,.08)' }}>
        <button style={S.btnGhost} onClick={() => setModal(null)}>Cancelar</button>
        <button style={S.btnGold}  onClick={() => onSave(d)}>✓ Salvar</button>
      </div>
    </Overlay>
  )
}
