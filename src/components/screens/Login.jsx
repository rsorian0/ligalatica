import { useState } from "react";
import { C, S, BF } from "../../constants/theme.js";
import { Logo } from "../ui/Logo.jsx";
import { Ico } from "../ui/Ico.jsx";
import { showToast } from "../ui/Toast.jsx";
import { sb, hasSb } from "../../lib/supabase.js";

export default function Login({onLogin, onPendingConfirmation}) {
  // ── Modo local (sem Supabase configurado): demo direto ──────────────────
  if(!hasSb) {
    const linkBtn={background:"none",border:"none",color:`${C.parch}55`,fontSize:11,cursor:"pointer",padding:0,fontFamily:BF};
    return (
      <div style={{minHeight:"100dvh",background:C.night,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
        <div style={{marginBottom:8,width:"100%",display:"flex",justifyContent:"center"}}><Logo variant={2} style={{width:"min(340px,80vw)",height:"auto"}}/></div>
        <button style={{...S.btnGold,fontSize:16,padding:"14px 36px",letterSpacing:"0.05em"}} onClick={()=>onLogin({email:"demo@ligalatica.app",name:"Demo"})}>
          Login
        </button>
        <p style={{fontFamily:BF,fontSize:10,color:`${C.parch}25`,marginTop:16,textAlign:"center"}}>Modo demo local · configure Supabase para auth real</p>
      </div>
    );
  }

  // ── Modo Supabase: Email + Senha ─────────────────────────────────────────
  const [mode,setMode]=useState("login"); // "login" | "signup" | "reset"
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [name,setName]=useState("");
  const [loading,setLoading]=useState(false);
  const [err,setErr]=useState("");
  const [msg,setMsg]=useState("");

  const inp={
    display:"block",width:"100%",boxSizing:"border-box",
    background:"rgba(0,0,0,.35)",border:"1px solid rgba(200,160,66,.25)",
    borderRadius:6,color:C.parch,fontFamily:BF,fontSize:14,padding:"10px 12px",
    outline:"none",marginBottom:12,
  };
  const card={
    width:"100%",maxWidth:360,background:"rgba(255,255,255,.04)",
    border:"1px solid rgba(200,160,66,.18)",borderRadius:12,padding:"28px 24px",
  };
  const linkBtn={background:"none",border:"none",color:`${C.parch}55`,fontSize:11,cursor:"pointer",padding:0,fontFamily:BF};

  const switchMode=(m)=>{setMode(m);setErr("");setMsg("");};

  async function handleSubmit(e){
    e.preventDefault();
    if(!email.trim()){setErr("Informe seu e-mail.");return;}
    setLoading(true);setErr("");setMsg("");

    if(mode==="reset"){
      const {error}=await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(),{
        redirectTo:`${window.location.origin}?reset=1`,
      });
      setLoading(false);
      if(error){setErr(error.message);return;}
      setMsg("E-mail de recuperação enviado! Verifique sua caixa de entrada.");
      return;
    }

    if(mode==="signup"){
      if(!password||password.length<6){setErr("Senha deve ter pelo menos 6 caracteres.");setLoading(false);return;}
      const {data,error}=await sb.auth.signUp({
        email:email.trim().toLowerCase(),
        password,
        options:{data:{name:name.trim()||email.split("@")[0]}},
      });
      setLoading(false);
      if(error){setErr(error.message);return;}
      if(data?.user?.identities?.length===0){setErr("E-mail já cadastrado. Tente fazer login.");return;}
      // Se confirmação de e-mail está ativa no Supabase, navega para a tela de espera
      if(onPendingConfirmation){
        onPendingConfirmation(email.trim().toLowerCase());
        return;
      }
      // Fallback: Supabase sem confirmação ativa (auto-confirm) — loga direto
      setMsg("Conta criada! Verifique seu e-mail para confirmar e depois faça login.");
      switchMode("login");
      return;
    }

    // login
    if(!password){setErr("Informe sua senha.");setLoading(false);return;}
    const {data,error}=await sb.auth.signInWithPassword({
      email:email.trim().toLowerCase(),
      password,
    });
    setLoading(false);
    if(error){
      if(error.message.includes("Invalid login")||error.message.includes("invalid_credentials"))
        setErr("E-mail ou senha incorretos.");
      else if(error.message.includes("Email not confirmed"))
        setErr("Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.");
      else setErr(error.message);
      return;
    }
    const u=data.user;
    onLogin({id:u.id,email:u.email,name:u.user_metadata?.name||u.email.split("@")[0]});
  }

  const titles={login:"Login",signup:"Criar conta",reset:"Recuperar senha"};
  const btnLabels={login:"Entrar",signup:"Criar conta",reset:"Enviar e-mail de recuperação"};

  return (
    <div style={{minHeight:"100dvh",background:C.night,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      <div style={{marginBottom:32,width:"100%",display:"flex",justifyContent:"center"}}><Logo variant={2} style={{width:"min(340px,80vw)",height:"auto"}}/></div>
      <div style={card}>
        <p style={{fontFamily:BF,fontWeight:700,fontSize:15,color:C.gold,marginBottom:16,textAlign:"center"}}>{titles[mode]}</p>
        <form onSubmit={handleSubmit}>
          {mode==="signup"&&<input style={inp} type="text" placeholder="Seu nome" value={name}
            onChange={e=>{setName(e.target.value);setErr("");}} autoComplete="name" autoFocus/>}
          <input style={inp} type="email" placeholder="seu@email.com" value={email}
            onChange={e=>{setEmail(e.target.value);setErr("");}} autoComplete="email" autoFocus={mode!=="signup"}/>
          {mode!=="reset"&&<input style={{...inp,marginBottom:4}} type="password" placeholder="Senha"
            value={password} onChange={e=>{setPassword(e.target.value);setErr("");}} autoComplete={mode==="login"?"current-password":"new-password"}/>}
          {mode==="login"&&<div style={{textAlign:"right",marginBottom:12}}>
            <button type="button" style={linkBtn} onClick={()=>switchMode("reset")}>Esqueci a senha</button>
          </div>}
          {err&&<p style={{color:C.red,fontSize:12,marginBottom:8,lineHeight:1.4}}>{err}</p>}
          {msg&&<p style={{color:C.emerald,fontSize:12,marginBottom:8,lineHeight:1.4}}>{msg}</p>}
          <button type="submit" disabled={loading}
            style={{...S.btnGold,width:"100%",fontSize:14,padding:"11px 0",marginTop:4,opacity:loading?.6:1}}>
            {loading?"Aguarde…":btnLabels[mode]}
          </button>
        </form>
        <div style={{textAlign:"center",marginTop:16}}>
          {mode==="login"&&<button style={linkBtn} onClick={()=>switchMode("signup")}>Não tem conta? Criar agora</button>}
          {mode==="signup"&&<button style={linkBtn} onClick={()=>switchMode("login")}>Já tem conta? Entrar</button>}
          {mode==="reset"&&<button style={linkBtn} onClick={()=>switchMode("login")}>← Voltar ao login</button>}
        </div>
      </div>
    </div>
  );
}

