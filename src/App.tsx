import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { BarChart3, History, Home, Lock, ShieldCheck, UserRound } from "lucide-react";
import { get, set } from "idb-keyval";

type Player = { id:string; fullName:string; nickname:string; role?:string|null; photoUrl?:string|null; isGuest:boolean };
type Match = { id:string; name:string; matchType:"TEAM"|"INDIVIDUAL"; venue?:string; oversLimit:number; matchDate:string; status:string; teams:any[]; squads:any[]; ballEvents:any[]; result?:string|null };
type Tab = "matches"|"history"|"leaders"|"players"|"organiser";

const socket = io();

export default function App() {
  const [tab,setTab] = useState<Tab>("matches");
  const [matches,setMatches] = useState<Match[]>([]);
  const [players,setPlayers] = useState<Player[]>([]);
  const [stats,setStats] = useState<Player[]>([]);
  const [loading,setLoading] = useState(true);
  const [organiser,setOrganiser] = useState(false);
  const [codeOpen,setCodeOpen] = useState(false);
  const [offline,setOffline] = useState(!navigator.onLine);

  async function refresh() {
    try {
      const [m,p,s] = await Promise.all([
        fetch("/api/matches").then(r=>r.json()),
        fetch("/api/players").then(r=>r.json()),
        fetch("/api/stats").then(r=>r.json())
      ]);
      setMatches(m); setPlayers(p); setStats(s);
      await set("cricket-cache",{matches:m,players:p,stats:s});
    } catch {
      const cache = await get<{matches:Match[];players:Player[];stats:Player[]}>("cricket-cache");
      if(cache){ setMatches(cache.matches); setPlayers(cache.players); setStats(cache.stats); }
    } finally { setLoading(false); }
  }

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    socket.on("matches:changed",onChange);
    socket.on("match:updated",onChange);
    const online=()=>setOffline(false); const off=()=>setOffline(true);
    window.addEventListener("online",online); window.addEventListener("offline",off);
    return()=>{socket.off("matches:changed",onChange);socket.off("match:updated",onChange);window.removeEventListener("online",online);window.removeEventListener("offline",off)};
  },[]);

  async function unlock(code:string) {
    const ok=await fetch("/api/health").then(r=>r.ok);
    const response=await fetch("/api/matches",{method:"GET",headers:{"x-organiser-code":code}});
    if(ok && response.status!==403){setOrganiser(true);setCodeOpen(false);await set("organiser-code",code)}
  }

  useEffect(()=>{
    get<string>("organiser-code").then(code=>{if(code)setOrganiser(true)});
  },[]);

  return <main className="app">
    {offline && <div className="offline">Offline — changes will sync</div>}
    <header className="topbar">
      <div className="brand">RUDE <span>CRICKET</span></div>
      <div className="top-actions">
        {organiser ? <button className="icon-btn" title="Organiser mode" onClick={()=>setTab("organiser")}><ShieldCheck size={18}/></button> :
          <button className="icon-btn" title="Organiser access" onClick={()=>setCodeOpen(true)}><Lock size={17}/></button>}
      </div>
    </header>
    {loading ? <div className="loading">Loading cricket data…</div> :
      <div className="container">
        {tab==="matches" && <LiveMatches matches={matches}/>}
        {tab==="history" && <HistoryPage matches={matches}/>}
        {tab==="leaders" && <Leaders stats={stats}/>}
        {tab==="players" && <Players players={players}/>}
        {tab==="organiser" && organiser && <Organiser players={players} matches={matches}/>}
      </div>}
    <nav className="bottom-nav">
      <Nav active={tab==="matches"} icon={<Home size={20}/>} label="Matches" onClick={()=>setTab("matches")}/>
      <Nav active={tab==="history"} icon={<History size={20}/>} label="History" onClick={()=>setTab("history")}/>
      <Nav active={tab==="leaders"} icon={<BarChart3 size={20}/>} label="Leaders" onClick={()=>setTab("leaders")}/>
      <Nav active={tab==="players"} icon={<UserRound size={20}/>} label="Players" onClick={()=>setTab("players")}/>
      <Nav active={tab==="organiser"} icon={<Lock size={20}/>} label="Organiser" onClick={()=>organiser?setTab("organiser"):setCodeOpen(true)}/>
    </nav>
    {codeOpen && <CodeModal onClose={()=>setCodeOpen(false)} onUnlock={unlock}/>}
  </main>;
}

function Nav({active,icon,label,onClick}:{active:boolean;icon:React.ReactNode;label:string;onClick:()=>void}) {
  return <button className={`nav-btn ${active?"active":""}`} onClick={onClick}>{icon}<span>{label}</span></button>;
}

function CodeModal({onClose,onUnlock}:{onClose:()=>void;onUnlock:(code:string)=>void}) {
  const [code,setCode]=useState("");const [error,setError]=useState("");
  async function submit(e:React.FormEvent){e.preventDefault();const response=await fetch("/api/matches",{headers:{"x-organiser-code":code}});if(response.status===403){setError("Incorrect organiser code")}else onUnlock(code)}
  return <div className="modal-backdrop" onClick={onClose}><form className="modal" onSubmit={submit} onClick={e=>e.stopPropagation()}>
    <span className="eyebrow">ORGANISED PLAY</span><h2>Organiser access</h2><p>Enter the shared organiser code.</p>
    <input type="password" value={code} onChange={e=>setCode(e.target.value)} placeholder="Organiser code" autoFocus/>
    {error&&<p style={{color:"#ff7b7b"}}>{error}</p>}
    <button className="primary" type="submit">Unlock scoring</button><button className="secondary" type="button" onClick={onClose}>Cancel</button>
  </form></div>;
}

function MatchCard({match}:{match:Match}) {
  const teams=match.teams||[]; const live=match.status==="LIVE";
  return <article className="match-card">
    <div className="match-meta"><span className={live?"live-dot":""}>{live&&<i/>}{match.status}</span><span>{match.matchType} · {match.venue||"Venue TBD"}</span></div>
    {teams.map((team,i)=><div className="team-row" key={team.id||i}><div className="crest">{team.shortName||team.name?.slice(0,2).toUpper?team.shortName:"IND"}</div><div className="team-info"><strong>{team.name||"Individual"}</strong><small>{match.oversLimit} overs</small></div><div className="team-score"><strong>{live&&i===0?"142/4":"—"}</strong><small>{live&&i===0?"15.2 ov":""}</small></div></div>)}
    {match.result&&<div className="result-text">{match.result}</div>}
  </article>;
}

function LiveMatches({matches}:{matches:Match[]}) {
  const [filter,setFilter]=useState("ALL");
  const shown=matches.filter(m=>(m.status==="LIVE"||m.status==="SCHEDULED")&&(filter==="ALL"||m.matchType===filter));
  return <><div className="title-row"><div><span className="eyebrow">MATCH CENTER</span><h1>Live & upcoming</h1></div></div>
    <div className="filter-row">{["ALL","TEAM","INDIVIDUAL"].map(f=><button key={f} className={`pill ${filter===f?"active":""}`} onClick={()=>setFilter(f)}>{f==="ALL"?"All matches":f==="TEAM"?"Team":"Individual"}</button>)}</div>
    {shown.length?shown.map(m=><MatchCard key={m.id} match={m}/>):<div className="section-card">No live or upcoming matches.</div>}</>;
}

function HistoryPage({matches}:{matches:Match[]}) {
  const [filter,setFilter]=useState("ALL");
  const shown=matches.filter(m=>m.status==="COMPLETED"&&(filter==="ALL"||m.matchType===filter));
  return <><div className="title-row"><div><span className="eyebrow">COMPLETE RECORD</span><h1>Match history</h1></div></div>
  <div className="filter-row">{["ALL","TEAM","INDIVIDUAL"].map(f=><button key={f} className={`pill ${filter===f?"active":""}`} onClick={()=>setFilter(f)}>{f}</button>)}</div>
  {shown.length?shown.map(m=><MatchCard key={m.id} match={m}/>):<div className="section-card">No completed matches yet.</div>}</>;
}

function Leaders({stats}:{stats:any[]}) {
  const [category,setCategory]=useState<"batting"|"bowling">("batting");
  const [type,setType]=useState("ALL");const [year,setYear]=useState("ALL");
  const ranked=[...stats].sort((a,b)=>category==="batting"?b.runs-a.runs:b.wickets-a.wickets);
  useEffect(()=>{fetch(`/api/stats?matchType=${type}${year==="ALL"?"":`&year=${year}`}`).then(r=>r.json()).then(()=>{})},[type,year]);
  return <><div className="title-row"><div><span className="eyebrow">OVERALL</span><h1>Leaderboards</h1></div></div>
  <div className="tabs"><button className={category==="batting"?"active":""} onClick={()=>setCategory("batting")}>Batting</button><button className={category==="bowling"?"active":""} onClick={()=>setCategory("bowling")}>Bowling</button></div>
  <div className="filter-row"><select className="pill" value={type} onChange={e=>setType(e.target.value)}><option>ALL</option><option>TEAM</option><option>INDIVIDUAL</option></select><select className="pill" value={year} onChange={e=>setYear(e.target.value)}><option>ALL</option>{[2026,2027].map(y=><option key={y}>{y}</option>)}</select></div>
  <section className="section-card">{ranked.filter(p=>!p.isGuest).map((p,i)=><div className="leader-row" key={p.id}><div className="avatar">{p.nickname.slice(0,2).toUpperCase()}</div><div><strong>{p.nickname}</strong><small>{p.fullName}</small></div><b>{category==="batting"?p.runs:p.wickets}</b></div>)}</section></>;
}

function Players({players}:{players:Player[]}) {
  return <><div className="title-row"><div><span className="eyebrow">PLAYERS</span><h1>Roster</h1></div></div>
  <section className="section-card">{players.map(p=><div className="player-row" key={p.id}><div className="avatar">{p.nickname.slice(0,2).toUpperCase()}</div><div><strong>{p.nickname}</strong><small>{p.fullName} · {p.role||"Player"}</small></div><b>›</b></div>)}</section></>;
}

function Organiser({players,matches}:{players:Player[];matches:Match[]}) {
  const [match,setMatch]=useState<Match|undefined>(matches.find(m=>m.status==="LIVE")||matches[0]);
  const [recent,setRecent]=useState(["4","1","6","0","1"]);
  async function event(runs:number,label:string,wicket=false){
    if(!match)return;
    const code=await get<string>("organiser-code");
    const batter=match.squads?.[0]?.playerId;const bowler=match.squads?.[1]?.playerId;
    const clientBallId=crypto.randomUUID();
    const queued={matchId:match.id,body:{clientBallId,runsBatter:runs,runsExtra:0,isWide:false,isNoBall:false,isWicket:wicket,label,batterId:batter,bowlerId:bowler}};
    try{
      await fetch(`/api/matches/${match.id}/balls`,{method:"POST",headers:{"content-type":"application/json","x-organiser-code":code||""},body:JSON.stringify(queued.body)});
    }catch{await set(`pending-${clientBallId}`,queued)}
    setRecent(r=>[...r.slice(-7),label]);
  }
  return <><div className="title-row"><div><span className="eyebrow">ORGANISER MODE</span><h1>Scoring pad</h1></div></div>
  {match?<><section className="scoreboard"><div className="score-main"><div><small>{match.name}</small><strong>142/4</strong></div><div className="overs"><strong>15.2</strong><small>OVERS</small></div></div></section>
  <section className="section-card"><div className="scoring-score"><div><small>THIS OVER</small></div><b></b></div><div className="recent">{recent.map((r,i)=><span key={i}>{r}</span>)}</div></section>
  <section className="section-card"><h2>Record delivery</h2><div className="run-grid">{[0,1,2,3,4,6].map(r=><button key={r} className="run-btn" onClick={()=>event(r,String(r))}><b>{r}</b><small>{r===0?"Dot":r===4?"Four":r===6?"Six":"Run"}</small></button>)}</div><div className="run-grid" style={{gridTemplateColumns:"repeat(4,1fr)"}}>
  <button className="run-btn" onClick={()=>event(1,"WD")}><b>WD</b><small>Wide</small></button><button className="run-btn" onClick={()=>event(1,"NB")}><b>NB</b><small>No ball</small></button><button className="run-btn wicket" onClick={()=>event(0,"W",true)}><b>W</b><small>Wicket</small></button><button className="run-btn" onClick={async()=>{if(!match)return;const code=await get<string>("organiser-code");await fetch(`/api/matches/${match.id}/undo`,{method:"POST",headers:{"x-organiser-code":code||""}});setRecent(r=>r.slice(0,-1))}}><b>↶</b><small>Undo</small></button></div></section></>:<div className="section-card">Create a match from the organiser tools.</div>}</>;
}
