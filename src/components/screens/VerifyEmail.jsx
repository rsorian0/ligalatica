import { useState } from "react";
import { C, S, BF } from "../../constants/theme.js";
import { Logo } from "../ui/Logo.jsx";
import { Ico } from "../ui/Ico.jsx";
import { sb } from "../../lib/supabase.js";

/**
 * Tela "Verifique seu e-mail" — exibida após signup com confirmação de e-mail obrigatória.
 * Permite reenviar o e-mail de confirmação e voltar ao login.
 *
 * Props:
 *  email   — endereço para o qual o link foi enviado
 *  onBack  — volta para a tela de login
 */
export default function VerifyEmail({ email = "", onBack }) {
  const [resent,   setResent]   = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [err,      setErr]      = useState("");

  async function handleResend() {
    setLoading(true);
    setErr("");
    const { error } = await sb.auth.resend({ type: "signup", email });
    setLoading(false);
    if (error) { setErr(error.message); return; }
    setResent(true);
  }

  return (
    <div style={{
      minHeight: "100dvh",
      background: C.night,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    }}>
      <div style={{ marginBottom: 32, width: "100%", display: "flex", justifyContent: "center" }}>
        <Logo variant={2} style={{ width: "min(340px,80vw)", height: "auto" }} />
      </div>

      <div style={{
        width: "100%",
        maxWidth: 360,
        background: "rgba(255,255,255,.04)",
        border: "1px solid rgba(200,160,66,.18)",
        borderRadius: 12,
        padding: "28px 24px",
        textAlign: "center",
      }}>
        {/* Ícone */}
        <div style={{
          width: 56, height: 56, borderRadius: "50%",
          background: `${C.gold}15`, border: `1.5px solid ${C.gold}40`,
          display: "flex", alignItems: "center", justifyContent: "center",
          margin: "0 auto 20px",
        }}>
          <Ico k="env" sz={5} />
        </div>

        <p style={{ fontFamily: BF, fontWeight: 700, fontSize: 15, color: C.gold, marginBottom: 12 }}>
          Verifique seu e-mail
        </p>

        <p style={{ fontFamily: BF, fontSize: 12, color: `${C.parch}80`, lineHeight: 1.7, marginBottom: 20 }}>
          Enviamos um link de confirmação para<br />
          <span style={{ color: C.parch, fontWeight: 700 }}>{email}</span>
          <br /><br />
          Clique no link do e-mail para ativar sua conta
          e depois volte aqui para entrar.
        </p>

        {err && (
          <p style={{ color: C.red, fontSize: 12, marginBottom: 12, lineHeight: 1.4 }}>{err}</p>
        )}

        {resent ? (
          <p style={{ color: C.emerald, fontSize: 12, marginBottom: 12, lineHeight: 1.4 }}>
            ✓ E-mail reenviado! Verifique sua caixa de entrada.
          </p>
        ) : (
          <button
            onClick={handleResend}
            disabled={loading}
            style={{ ...S.btnGhost, width: "100%", fontSize: 13, marginBottom: 12, opacity: loading ? 0.6 : 1 }}
          >
            {loading ? "Aguarde…" : "Reenviar e-mail de confirmação"}
          </button>
        )}

        <button
          onClick={onBack}
          style={{
            background: "none", border: "none",
            color: `${C.parch}55`, fontSize: 11,
            cursor: "pointer", padding: 0,
            fontFamily: BF,
          }}
        >
          ← Voltar ao login
        </button>
      </div>

      <p style={{ fontFamily: BF, fontSize: 10, color: `${C.parch}25`, marginTop: 24, textAlign: "center" }}>
        Não recebeu? Confira a pasta de spam.
      </p>
    </div>
  );
}
