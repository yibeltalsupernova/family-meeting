"use client";
import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function signIn() {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError(`መግባት አልተቻለም፦ ${error.message}`);
    else window.location.href = "/meeting";
  }

  return (
    <main>
      <h1>ግባ</h1>
      <input type="email" placeholder="ኢሜይል" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" placeholder="የይለፍ ቃል" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="primary" onClick={signIn}>ግባ</button>
      <p className="status">{error}</p>
    </main>
  );
}
