"use client";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { cacheGet, cacheSet, hashPin, pendingCount, queueSubmission, syncQueue } from "../../lib/offline";

type Family = { id: string; name: string };
type Member = { id: string; family_id: string; full_name: string; pin_hash: string | null };
type Doc = { id: string; title: string; eth_year: number; eth_month: number; file_url: string | null };
type Data = { families: Family[]; members: Member[]; doc: Doc | null };
type Draft = {
  id: string; started?: string; ended?: string; photo?: string;
  present: Record<string, string>; points: string; decisions: string; submitted?: boolean;
};

const MONTHS = ["መስከረም","ጥቅምት","ኅዳር","ታኅሣሥ","ጥር","የካቲት","መጋቢት","ሚያዝያ","ግንቦት","ሰኔ","ሐምሌ","ነሐሴ","ጳጉሜን"];
const emptyDraft = (): Draft => ({ id: crypto.randomUUID(), present: {}, points: "", decisions: "" });

async function loadData(): Promise<Data | undefined> {
  if (navigator.onLine) {
    const [f, m, d] = await Promise.all([
      supabase.from("org_units").select("id,name").eq("level", "family").order("name"),
      supabase.from("members").select("id,family_id,full_name,pin_hash").eq("active", true).order("full_name"),
      supabase.from("documents").select("*").order("eth_year", { ascending: false }).order("eth_month", { ascending: false }).limit(1),
    ]);
    if (!f.error && !m.error && !d.error && f.data.length) {
      const data = { families: f.data, members: m.data, doc: d.data[0] ?? null };
      await cacheSet("data", data);
      return data;
    }
  }
  return cacheGet<Data>("data");
}

function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 800 / img.width);
      const c = document.createElement("canvas");
      c.width = img.width * scale;
      c.height = img.height * scale;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.6));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export default function Meeting() {
  const [data, setData] = useState<Data>();
  const [familyId, setFamilyId] = useState("");
  const [draft, setDraft] = useState<Draft>();
  const [pins, setPins] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(0);
  const [msg, setMsg] = useState("በመጫን ላይ...");

  async function sync() {
    const error = await syncQueue();
    setPending(await pendingCount());
    if (error) setMsg(`መላክ አልተቻለም፦ ${error}`);
  }

  useEffect(() => {
    loadData().then((d) => {
      setData(d);
      setMsg(d ? "" : "መረጃ የለም። ኢንተርኔት ባለበት ይግቡ፣ seed.sql መሮጡንም ያረጋግጡ።");
      if (d) setFamilyId(d.families[0].id);
    });
    sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, []);

  const key = `draft:${familyId}:${data?.doc?.id}`;
  useEffect(() => {
    if (!familyId) return;
    setDraft(undefined);
    cacheGet<Draft>(key).then((d) => setDraft(d ?? emptyDraft()));
  }, [key, familyId]);

  function update(change: Partial<Draft>) {
    setDraft((old) => {
      const next = { ...old!, ...change };
      cacheSet(key, next);
      return next;
    });
  }

  async function verify(m: Member) {
    if (m.pin_hash !== (await hashPin(m.id, pins[m.id] ?? ""))) return setMsg(`${m.full_name}፦ PIN አልተዛመደም`);
    setMsg("");
    setPins((p) => ({ ...p, [m.id]: "" }));
    update({ present: { ...draft!.present, [m.id]: new Date().toISOString() } });
  }

  async function submit() {
    const d = draft!;
    if (!d.started || !d.ended) return setMsg("ውይይቱን ጀምረው ይጨርሱ።");
    if (!Object.keys(d.present).length) return setMsg("ቢያንስ አንድ አባል በPIN ያረጋግጡ።");
    if (!d.points.trim()) return setMsg("የተነሱ ነጥቦችን ይጻፉ።");
    if (!d.photo) return setMsg("የቡድን ፎቶ ያንሱ።");
    await queueSubmission({
      meeting: { id: d.id, family_id: familyId, document_id: data!.doc!.id, started_at: d.started, ended_at: d.ended, photo_url: d.photo, status: "submitted" },
      attendance: Object.entries(d.present).map(([member_id, marked_at]) => ({ meeting_id: d.id, member_id, marked_at, pin_verified: true })),
      minutes: { id: d.id, meeting_id: d.id, points: d.points, decisions: d.decisions },
    });
    update({ submitted: true });
    setMsg("ተቀምጧል። ኢንተርኔት ሲኖር ይላካል።");
    await sync();
  }

  if (!data || !draft) return <main><p className="status">{msg}</p><a href="/login">ግባ</a></main>;

  const members = data.members.filter((m) => m.family_id === familyId);
  const doc = data.doc;
  const locked = draft.submitted;

  return (
    <main>
      <h1>ወርሃዊ የቤተሰብ ውይይት</h1>
      <select value={familyId} onChange={(e) => setFamilyId(e.target.value)}>
        {data.families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
      </select>
      <p>{pending ? `ያልተላከ፦ ${pending}` : "ሁሉም ተልኳል"}</p>
      <p className="status" role="status">{msg}</p>
      {!doc ? <p>የወሩ ሰነድ አልተጫነም።</p> : (
        <>
          <h2>{MONTHS[doc.eth_month - 1]} {doc.eth_year}፦ {doc.title}</h2>
          {doc.file_url && <a className="btn" href={doc.file_url} target="_blank" rel="noreferrer">ሰነዱን አንብብ</a>}
          <fieldset disabled={locked} style={{ border: 0, padding: 0, margin: 0 }}>
            <p><button disabled={!!draft.ended} onClick={() => update(draft.started ? { ended: new Date().toISOString() } : { started: new Date().toISOString() })}>
              {draft.ended ? "ውይይቱ ተጠናቋል" : draft.started ? "ውይይት ጨርስ" : "ውይይት ጀምር"}
            </button></p>
            <h2>ተገኝተዋል {Object.keys(draft.present).length} / {members.length}</h2>
            {members.map((m) => (
              <div className="row" key={m.id}>
                <span>{m.full_name}</span>
                {draft.present[m.id] ? <b>✓ ተረጋግጧል</b> : (
                  <>
                    <input type="password" inputMode="numeric" maxLength={6} placeholder="PIN" aria-label={`PIN ${m.full_name}`}
                      value={pins[m.id] ?? ""} onChange={(e) => setPins({ ...pins, [m.id]: e.target.value })} />
                    <button onClick={() => verify(m)}>አረጋግጥ</button>
                  </>
                )}
              </div>
            ))}
            <h2>ቃለ ጉባኤ</h2>
            <textarea rows={5} placeholder="የተነሱ ነጥቦች" value={draft.points} onChange={(e) => update({ points: e.target.value })} />
            <textarea rows={3} placeholder="ውሳኔዎች" value={draft.decisions} onChange={(e) => update({ decisions: e.target.value })} />
            <label>የቡድን ፎቶ
              <input type="file" accept="image/*" capture="environment"
                onChange={async (e) => e.target.files?.[0] && update({ photo: await shrink(e.target.files[0]) })} />
            </label>
            {draft.photo && <img src={draft.photo} alt="የቡድን ፎቶ" />}
            <p><button className="primary" onClick={submit}>{locked ? "ገብቷል" : "አስገባ"}</button></p>
          </fieldset>
        </>
      )}
    </main>
  );
}
