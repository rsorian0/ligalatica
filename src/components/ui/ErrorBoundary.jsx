import { Component } from "react";
import { C, BF } from "../../constants/theme.js";

/**
 * ErrorBoundary — captura erros de render em produção e exibe uma mensagem
 * útil em vez da tela azul silenciosa.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("[Ligalatica] Erro de renderização:", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    const msg = this.state.error?.message || String(this.state.error);

    return (
      <div style={{
        minHeight: "100dvh",
        background: C.nightDark,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 32,
        fontFamily: BF,
        color: C.parch,
        gap: 20,
        textAlign: "center",
      }}>
        <img src="/logo2.svg" height={80} alt="Ligalatica" style={{ opacity: 0.7 }} />
        <div>
          <p style={{ fontFamily: "'Silkscreen',monospace", fontSize: 16, color: C.gold, marginBottom: 8 }}>
            Algo deu errado
          </p>
          <p style={{ fontSize: 13, color: `${C.parch}60`, maxWidth: 420, lineHeight: 1.6 }}>
            {msg}
          </p>
        </div>
        <button
          onClick={() => window.location.reload()}
          style={{
            background: C.gold,
            color: C.nightDark,
            border: "none",
            padding: "10px 28px",
            fontSize: 13,
            fontWeight: 700,
            cursor: "pointer",
            fontFamily: "'Silkscreen',monospace",
          }}
        >
          Recarregar página
        </button>
        <details style={{ fontSize: 11, color: `${C.parch}30`, maxWidth: 500, textAlign: "left" }}>
          <summary style={{ cursor: "pointer" }}>Detalhes técnicos</summary>
          <pre style={{ marginTop: 8, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{msg}</pre>
        </details>
      </div>
    );
  }
}
