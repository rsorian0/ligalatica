import { useState } from "react";
import { C, S } from "../../constants/theme.js";
import { Ico } from "../ui/Ico.jsx";
import { showToast } from "../ui/Toast.jsx";

const MAX_TEXT = 2000;
const LINK_REGEX = /^https?:\/\/.+/;

function Section({ title, icon, children }) {
  return (
    <div style={{ ...S.card, padding: "18px 20px", marginBottom: 14 }}>
      <p style={{ ...S.label, marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
        <Ico k={icon} sz={2} /> {title}
      </p>
      {children}
    </div>
  );
}

function EmptyState({ text }) {
  return <p style={{ fontSize: 13, color: `${C.parch}30`, fontStyle: "italic" }}>{text}</p>;
}

export default function Sobre({ camp, role, goTo, updCamp }) {
  const sobre = camp?.sobre || {};
  const [editing, setEditing] = useState(null); // "mundo" | "regras" | "avisos" | "links"
  const [draft, setDraft]     = useState({});
  const [newLink, setNewLink] = useState({ label: "", url: "" });

  if (!camp) return null;
  const isMestre = role === "mestre";

  const startEdit = (field) => {
    setDraft({ ...sobre });
    setNewLink({ label: "", url: "" });
    setEditing(field);
  };

  const cancelEdit = () => { setEditing(null); setDraft({}); };

  const saveField = (field) => {
    updCamp(c => ({ ...c, sobre: { ...(c.sobre || {}), [field]: draft[field] } }));
    setEditing(null);
    showToast("Salvo", "success");
  };

  const addLink = () => {
    const { label, url } = newLink;
    if (!label.trim()) return showToast("Informe o nome do link", "error");
    if (!LINK_REGEX.test(url.trim())) return showToast("URL inválida (precisa começar com http)", "error");
    const links = [...(draft.links || []), { label: label.trim(), url: url.trim() }];
    setDraft(d => ({ ...d, links }));
    setNewLink({ label: "", url: "" });
  };

  const removeLink = (i) => setDraft(d => ({ ...d, links: d.links.filter((_, j) => j !== i) }));

  const saveLinks = () => {
    updCamp(c => ({ ...c, sobre: { ...(c.sobre || {}), links: draft.links || [] } }));
    setEditing(null);
    showToast("Links salvos", "success");
  };

  const EditBtn = ({ field }) => isMestre ? (
    <button onClick={() => startEdit(field)}
      style={{ background: "none", border: "none", color: `${C.parch}30`, cursor: "pointer", fontSize: 11, padding: "2px 6px", marginLeft: "auto", display: "flex", alignItems: "center", gap: 4 }}>
      <Ico k="pen" sz={2} /> Editar
    </button>
  ) : null;

  return (
    <div>
      {/* Header */}
      <div style={{ background: `${C.night}cc`, borderBottom: "1px solid rgba(255,255,255,.08)", padding: "16px 16px" }}>
        <div style={{ maxWidth: 720, margin: "0 auto" }}>
          <button onClick={() => goTo("mesa")} style={{ background: "none", border: "none", color: `${C.parch}30`, cursor: "pointer", fontSize: 11, padding: 0, marginBottom: 8, display: "block" }}>
            ← {camp.title}
          </button>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: C.parch, margin: 0 }}>Sobre a mesa</h1>
          <p style={{ fontSize: 12, color: `${C.parch}40`, marginTop: 4 }}>
            {isMestre ? "Edite as informações da campanha abaixo." : "Informações da campanha fornecidas pelo mestre."}
          </p>
        </div>
      </div>

      <div style={{ maxWidth: 720, margin: "0 auto", padding: "20px 16px" }}>

        {/* ── Mundo / Cenário ─────────────────────────────── */}
        <Section title="Mundo / Cenário" icon="map">
          <div style={{ display: "flex", alignItems: "flex-start" }}>
            <div style={{ flex: 1 }}>
              {editing === "mundo" ? (
                <>
                  <textarea
                    style={{ ...S.textarea, height: 140, marginBottom: 4 }}
                    maxLength={MAX_TEXT}
                    value={draft.mundo || ""}
                    onChange={e => setDraft(d => ({ ...d, mundo: e.target.value }))}
                    placeholder="Descreva o cenário, o mundo, a atmosfera da campanha…"
                    autoFocus
                  />
                  <p style={{ fontSize: 11, color: `${C.parch}30`, textAlign: "right", marginBottom: 10 }}>
                    {(draft.mundo || "").length}/{MAX_TEXT}
                  </p>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button style={S.btnGold} onClick={() => saveField("mundo")}>✓ Salvar</button>
                    <button style={S.btnGhost} onClick={cancelEdit}>Cancelar</button>
                  </div>
                </>
              ) : sobre.mundo
                ? <p style={{ fontSize: 14, color: `${C.parch}80`, lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{sobre.mundo}</p>
                : <EmptyState text={isMestre ? "Nenhum cenário cadastrado. Clique em Editar." : "Nenhum cenário cadastrado pelo mestre ainda."} />
              }
            </div>
            {editing !== "mundo" && <EditBtn field="mundo" />}
          </div>
        </Section>

        {/* ── Regras da casa ──────────────────────────────── */}
        <Section title="Regras da casa" icon="list">
          <div style={{ display: "flex", alignItems: "flex-start" }}>
            <div style={{ flex: 1 }}>
              {editing === "regras" ? (
                <>
                  <textarea
                    style={{ ...S.textarea, height: 120, marginBottom: 4 }}
                    maxLength={MAX_TEXT}
                    value={draft.regras || ""}
                    onChange={e => setDraft(d => ({ ...d, regras: e.target.value }))}
                    placeholder="Variantes de regras, houserules, ajustes do sistema…"
                    autoFocus
                  />
                  <p style={{ fontSize: 11, color: `${C.parch}30`, textAlign: "right", marginBottom: 10 }}>
                    {(draft.regras || "").length}/{MAX_TEXT}
                  </p>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button style={S.btnGold} onClick={() => saveField("regras")}>✓ Salvar</button>
                    <button style={S.btnGhost} onClick={cancelEdit}>Cancelar</button>
                  </div>
                </>
              ) : sobre.regras
                ? <p style={{ fontSize: 14, color: `${C.parch}80`, lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{sobre.regras}</p>
                : <EmptyState text={isMestre ? "Nenhuma regra da casa cadastrada. Clique em Editar." : "Nenhuma regra da casa cadastrada pelo mestre ainda."} />
              }
            </div>
            {editing !== "regras" && <EditBtn field="regras" />}
          </div>
        </Section>

        {/* ── Avisos de conteúdo ──────────────────────────── */}
        <Section title="Avisos de conteúdo" icon="alert">
          <div style={{ display: "flex", alignItems: "flex-start" }}>
            <div style={{ flex: 1 }}>
              {editing === "avisos" ? (
                <>
                  <textarea
                    style={{ ...S.textarea, height: 100, marginBottom: 4 }}
                    maxLength={MAX_TEXT}
                    value={draft.avisos || ""}
                    onChange={e => setDraft(d => ({ ...d, avisos: e.target.value }))}
                    placeholder="Temas sensíveis presentes na campanha, linhas e véus, ferramentas de segurança…"
                    autoFocus
                  />
                  <p style={{ fontSize: 11, color: `${C.parch}30`, textAlign: "right", marginBottom: 10 }}>
                    {(draft.avisos || "").length}/{MAX_TEXT}
                  </p>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button style={S.btnGold} onClick={() => saveField("avisos")}>✓ Salvar</button>
                    <button style={S.btnGhost} onClick={cancelEdit}>Cancelar</button>
                  </div>
                </>
              ) : sobre.avisos
                ? <p style={{ fontSize: 14, color: `${C.parch}80`, lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{sobre.avisos}</p>
                : <EmptyState text={isMestre ? "Nenhum aviso cadastrado. Clique em Editar." : "Nenhum aviso de conteúdo cadastrado pelo mestre ainda."} />
              }
            </div>
            {editing !== "avisos" && <EditBtn field="avisos" />}
          </div>
        </Section>

        {/* ── Links externos ──────────────────────────────── */}
        <Section title="Links externos" icon="link">
          <div style={{ display: "flex", alignItems: "flex-start" }}>
            <div style={{ flex: 1 }}>
              {editing === "links" ? (
                <>
                  {(draft.links || []).map((lk, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span style={{ fontSize: 13, color: C.parch, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {lk.label} — <span style={{ color: C.gold, fontSize: 12 }}>{lk.url}</span>
                      </span>
                      <button onClick={() => removeLink(i)} style={{ background: "none", border: "none", color: "rgba(220,80,80,.7)", cursor: "pointer", fontSize: 16, padding: "0 4px" }}>×</button>
                    </div>
                  ))}
                  <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                    <input style={{ ...S.input, flex: "1 1 120px", minWidth: 100 }} placeholder="Nome (ex: Discord)" value={newLink.label} onChange={e => setNewLink(l => ({ ...l, label: e.target.value }))} />
                    <input style={{ ...S.input, flex: "2 1 200px", minWidth: 140 }} placeholder="https://..." value={newLink.url} onChange={e => setNewLink(l => ({ ...l, url: e.target.value }))} />
                    <button style={{ ...S.btnGhost, fontSize: 12, whiteSpace: "nowrap" }} onClick={addLink}>+ Adicionar</button>
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                    <button style={S.btnGold} onClick={saveLinks}>✓ Salvar</button>
                    <button style={S.btnGhost} onClick={cancelEdit}>Cancelar</button>
                  </div>
                </>
              ) : (sobre.links || []).length > 0
                ? (sobre.links || []).map((lk, i) => (
                    <a key={i} href={lk.url} target="_blank" rel="noreferrer"
                      style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 8, background: "rgba(212,166,90,.06)", border: "1px solid rgba(212,166,90,.15)", marginBottom: 8, textDecoration: "none" }}>
                      <Ico k="link" sz={2} />
                      <span style={{ fontSize: 14, color: C.gold, fontWeight: 600 }}>{lk.label}</span>
                      <span style={{ fontSize: 11, color: `${C.parch}40`, marginLeft: "auto", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180 }}>{lk.url}</span>
                    </a>
                  ))
                : <EmptyState text={isMestre ? "Nenhum link cadastrado. Clique em Editar." : "Nenhum link externo cadastrado pelo mestre ainda."} />
              }
            </div>
            {editing !== "links" && <EditBtn field="links" />}
          </div>
        </Section>

      </div>
    </div>
  );
}
