"use client";
import {CSSProperties,FormEvent,useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import { recordLearningActivity } from "@/lib/unified-progress";
import { ResultExtras } from "@/components/daily-challenge/ResultExtras";
import {ArrowRight,BookOpen,CheckCircle2,ChevronDown,Clock3,Copy,Flame,FlaskConical,GraduationCap,LockKeyhole,Play,Share2,ShieldCheck,Sparkles,Trophy} from "lucide-react";

type PublicQuestion={id:string;topic:string;question:string;options:{value:string;label:string}[]};
type ActiveChallenge={attemptId:string;token:string;date:string;expiresAt:string;resetAt:string;questions:PublicQuestion[];timePerQuestionSeconds:number};
type Completed={expired:boolean;score:number;correctCount:number;total:number;elapsedMs:number;explanations:{id:string;correctValue:string;explanation:string;href?:string;linkTitle?:string}[]};
type StartResponse={ok:true;challenge:ActiveChallenge}|{ok:false;error:string};
async function dailyRequest<T>(action:"start"|"submit",payload:unknown):Promise<T>{
 const timeout=new AbortController();
 const timer=window.setTimeout(()=>timeout.abort(),20000);
 try{
  const response=await fetch("/api/daily-challenge/"+action,{
   method:"POST",credentials:"same-origin",cache:"no-store",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify(payload),signal:timeout.signal
  });
  const json=await response.json().catch(()=>null) as ({error?:string}&T)|null;
  if(!response.ok){
   throw new Error(json?.error || (response.status===503
    ?"Challenge service is temporarily unavailable. Please try again shortly."
    :"Connection interrupted. Refresh the page and try again."));
  }
  if(!json)throw new Error("Unexpected server response. Please reload and try again.");
  return json;
 }catch(e){
  if(e instanceof Error && e.name==="AbortError")throw new Error("The request timed out. Please check your connection and retry.");
  throw e;
 }finally{window.clearTimeout(timer)}
}

function TimerRing({seconds,total}:{seconds:number;total:number}){
 const r=22,c=2*Math.PI*r;
 const frac=Math.max(0,Math.min(1,seconds/Math.max(1,total)));
 return <span className={"dc-timer "+(seconds<=8?"dc-timer-urgent":"")} role="timer" aria-label={seconds+" seconds left"}>
  <svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r={r} className="dc-ring-bg"/><circle cx="28" cy="28" r={r} className="dc-ring-fg" strokeDasharray={c} strokeDashoffset={c*(1-frac)} transform="rotate(-90 28 28)"/></svg>
  <b>{seconds}</b><small>s</small>
 </span>;
}
function ScoreRing({score}:{score:number}){
 const r=68,c=2*Math.PI*r;
 return <div className="dc-score-ring" style={{"--c":c,"--off":c*(1-score/100)} as CSSProperties}>
  <svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r={r} className="dc-score-bg"/><circle cx="80" cy="80" r={r} className="dc-score-fg" transform="rotate(-90 80 80)"/></svg>
  <div className="dc-score-number" aria-live="polite">{score}<span>/100</span></div>
 </div>;
}

const motivational=[
 "Clinical reasoning activated. The diagnosis is in the details.",
 "Nice work. The best clinicians are curious, not just quick.",
 "You've completed today's learning mission. Come back tomorrow for a new challenge."
];

function ShareScoreButtons({score, correctCount, total}:{score:number; correctCount:number; total:number}){
  const [copied, setCopied] = useState(false);
  const shareText = `I scored ${score}/100 (${correctCount}/${total}) on today's PNA Daily Clinical Challenge! Can you beat my score?`;
  const shareUrl = "https://physionexusacademy.com/daily-challenge";

  async function handleNativeShare(){
    if(navigator.share){
      try{
        await navigator.share({title:"PNA Daily Clinical Challenge", text:shareText, url:shareUrl});
      }catch{}
    }
  }

  function handleWhatsApp(){
    const url = `https://wa.me/?text=${encodeURIComponent(shareText + " " + shareUrl)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function handleCopy(){
    try{
      await navigator.clipboard.writeText(shareText + "\n" + shareUrl);
      setCopied(true);
      setTimeout(()=>setCopied(false), 2000);
    }catch{}
  }

  return (
    <div className="dc-share-row">
      <p className="dc-share-label">Share your score</p>
      <div className="dc-share-buttons">
        <button type="button" className="dc-share-btn dc-share-whatsapp" onClick={handleWhatsApp} aria-label="Share on WhatsApp">
          WhatsApp
        </button>
        {typeof navigator !== "undefined" && !!navigator.share && (
          <button type="button" className="dc-share-btn" onClick={handleNativeShare} aria-label="Share">
            <Share2 className="h-3.5 w-3.5" /> Share
          </button>
        )}
        <button type="button" className="dc-share-btn" onClick={handleCopy} aria-label="Copy score">
          <Copy className="h-3.5 w-3.5" /> {copied ? "Copied!" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function ContinueLearning(){
  const items = [
    { href: "/virtual-patient", title: "Virtual Patient", desc: "Examine a 3D patient and practise clinical reasoning", icon: FlaskConical },
    { href: "/conditions", title: "Conditions & Treatment", desc: "Complete guides with staged plans and expert detail", icon: BookOpen },
    { href: "/learn", title: "PNA Teacher", desc: "Step-by-step lessons with checks and flashcards", icon: GraduationCap },
  ];
  return (
    <div className="dc-continue">
      <p className="dc-continue-label">Continue learning</p>
      <div className="dc-continue-grid">
        {items.map((item) => (
          <Link key={item.href} href={item.href} className="dc-continue-card">
            <span className="dc-continue-icon"><item.icon className="h-4 w-4" /></span>
            <span className="dc-continue-copy">
              <strong>{item.title}</strong>
              <span>{item.desc}</span>
            </span>
            <ArrowRight className="h-4 w-4 dc-continue-arrow" />
          </Link>
        ))}
      </div>
    </div>
  );
}

export function DailyChallengeClient(){
 const [name,setName]=useState("");
 const [email,setEmail]=useState("");
 const [consent,setConsent]=useState(false);
 const [active,setActive]=useState<ActiveChallenge|null>(null);
 const [step,setStep]=useState(0);
 const [selected,setSelected]=useState<Record<string,string>>({});
 const answersRef=useRef<Record<string,string>>({});
 const [deadline,setDeadline]=useState(0);
 const [seconds,setSeconds]=useState(30);
 const [result,setResult]=useState<Completed|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 const [reviewOpen,setReviewOpen]=useState(false);
 const inFlight=useRef(false);
 const playRef=useRef<HTMLDivElement>(null);
 const questionTitleRef=useRef<HTMLHeadingElement>(null);
 const current=active?.questions[step];
 useEffect(()=>{
  if(!active)return;
  const frame=window.requestAnimationFrame(()=>{
   const panel=playRef.current;
   if(!panel)return;
   const top=window.scrollY+panel.getBoundingClientRect().top-88;
   window.scrollTo({top:Math.max(0,top),behavior:"instant" as ScrollBehavior});
   if(!result)questionTitleRef.current?.focus({preventScroll:true});
  });
  return()=>window.cancelAnimationFrame(frame);
 },[active,step,result]);
 useEffect(()=>{
  try{
   const raw=sessionStorage.getItem("pna-daily-running-v1");
   if(!raw)return;
   const saved=JSON.parse(raw) as {
    active:ActiveChallenge;step:number;selected:Record<string,string>;deadline:number
   };
   if(!saved?.active?.attemptId||!saved.active.token||!Array.isArray(saved.active.questions))return;
   const dayParts=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
   const part=(type:string)=>dayParts.find(x=>x.type===type)?.value||"";
   const date=part("year")+"-"+part("month")+"-"+part("day");
   if(saved.active.date!==date){sessionStorage.removeItem("pna-daily-running-v1");return;}
   setActive(saved.active);
   setStep(Math.min(Math.max(0,saved.step||0),saved.active.questions.length-1));
   const answers=saved.selected||{};
   answersRef.current=answers;
   setSelected(answers);
   const time=Math.min(saved.deadline||Date.now(),Date.parse(saved.active.expiresAt));
   setDeadline(time);
   setSeconds(Math.max(0,Math.ceil((time-Date.now())/1000)));
  }catch{try{sessionStorage.removeItem("pna-daily-running-v1")}catch{}}
 },[]);
 useEffect(()=>{
  if(!active||result)return;
  try{sessionStorage.setItem("pna-daily-running-v1",JSON.stringify({
   active,step,selected,deadline
  }));}catch{}
 },[active,step,selected,deadline,result]);
 useEffect(()=>{
  if(!active)return;
  const interval=window.setInterval(()=>{
   const parts=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
   const get=(type:string)=>parts.find(x=>x.type===type)?.value||"";
   const today=get("year")+"-"+get("month")+"-"+get("day");
   if(today!==active.date&&result){
    try{sessionStorage.removeItem("pna-daily-running-v1")}catch{}
    setActive(null);setResult(null);setSelected({});answersRef.current={};
    setError("A new daily challenge has arrived! You can enter again.");
   }
  },5000);
  return()=>window.clearInterval(interval);
 },[active,result]);
 const finish=useCallback(async()=>{
  if(!active||inFlight.current)return;
  inFlight.current=true;
  setLoading(true);setError("");
  try{
   const saved=await dailyRequest<Completed>("submit",{
    attemptId:active.attemptId,token:active.token,answers:answersRef.current
   });
   setResult(saved);
   if(!saved.expired){
    recordLearningActivity("daily-challenge",10+saved.correctCount*5,"daily:"+active.date,"Daily Clinical Challenge completed",saved.total>0?saved.correctCount/saved.total*100:undefined);
   }
   try{sessionStorage.removeItem("pna-daily-running-v1")}catch{}
   window.dispatchEvent(new Event("pna-daily-score-saved"));
  }catch(e){
   setError(e instanceof Error?e.message:"Your attempt couldn't be saved. Please check your connection.");
  }finally{setLoading(false);inFlight.current=false;}
 },[active]);
 const advance=useCallback(async()=>{
  if(!active||inFlight.current||result)return;
  if(step===active.questions.length-1){
   await finish();
  }else{
   setStep(v=>v+1);
   const next=Date.now()+active.timePerQuestionSeconds*1000;
   setDeadline(Math.min(next,Date.parse(active.expiresAt)));
   setSeconds(active.timePerQuestionSeconds);
  }
 },[active,step,result,finish]);
 const advancing=useRef(false);
 useEffect(()=>{
  if(!active||result||!deadline)return;
  const timer=window.setInterval(()=>{
   const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
   setSeconds(left);
   if(left===0&&!advancing.current){
    advancing.current=true;
    void advance().finally(()=>{advancing.current=false});
   }
  },200);
  return()=>window.clearInterval(timer);
 },[active,deadline,result,advance]);
 async function start(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(loading)return;
  setError("");setLoading(true);
  try{
   const outcome=await dailyRequest<StartResponse>("start",{fullName:name,email,consent});
   if(!outcome.ok){setError(outcome.error);return;}
   const session=outcome.challenge;
   setActive(session);setStep(0);setSelected({});answersRef.current={};
   setResult(null);
   setReviewOpen(false);
   setError("");
   setDeadline(Math.min(Date.now()+session.timePerQuestionSeconds*1000,Date.parse(session.expiresAt)));
   setSeconds(session.timePerQuestionSeconds);
  }catch(e){setError(e instanceof Error?e.message:"Could not begin the challenge. Please try again.");}
  finally{setLoading(false)}
 }
 function pick(value:string){
  if(!current||loading||result||seconds<=0)return;
  const newAnswers={...answersRef.current,[current.id]:value};
  answersRef.current=newAnswers;
  setSelected(newAnswers);
 }
 function replayReview(){setReviewOpen(v=>!v)}
 const currentSelection=current?selected[current.id]:undefined;
 return <div ref={playRef} className="dc-play" data-pna-daily-challenge="v1">
  {!active?<div className="dc-onboarding">
   <div className="dc-mission-mast">
    <span className="dc-mission-stamp"><Flame className="h-4 w-4"/> A NEW MISSION EVERY DAY</span>
    <h2 className="mt-4 font-serif text-3xl font-bold leading-tight dc-ink">Five questions.<br/><span className="dc-accent">One shot at the leaderboard.</span></h2>
    <p className="mt-4 max-w-xl text-sm leading-7 dc-muted">Complete today's physiotherapy knowledge challenge. Each correct answer earns 20 points. Scores go straight to the public daily, monthly and yearly rankings.</p>
    <div className="mt-5 grid grid-cols-3 gap-2">
     {[{value:"05",text:"Questions",icon:BookOpen},{value:"30s",text:"Each question",icon:Clock3},{value:"100",text:"Max points",icon:Trophy}].map(item=>
      <div key={item.text} className="dc-mission-stat"><item.icon className="h-5 w-5 dc-accent"/><strong>{item.value}</strong><span>{item.text}</span></div>)}
    </div>
   </div>
   <form onSubmit={start} className="dc-signup">
    <p className="dc-eyebrow"><Play className="mr-1 inline h-4 w-4"/> YOUR MISSION PASS</p>
    <h3 className="mt-2 text-lg font-bold dc-ink">Enter the Daily Challenge</h3>
    <label htmlFor="dc-name" className="dc-label">Leaderboard display name</label>
    <input id="dc-name" autoComplete="name" required minLength={2} maxLength={60} placeholder="Your full name" className="dc-input" value={name} onChange={e=>setName(e.target.value)}/>
    <label htmlFor="dc-email" className="dc-label">Gmail address</label>
    <input id="dc-email" autoComplete="email" type="email" required placeholder="you@gmail.com" className="dc-input" value={email} onChange={e=>setEmail(e.target.value)}/>
    <label className="mt-5 flex items-start gap-2 text-xs leading-6 dc-muted">
     <input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-teal-700"/>
     <span>I agree to publish my display name, earned score and completed challenge count on the public leaderboard. My email will not appear publicly. I also agree to receive a daily reminder e-mail from PNA; every e-mail has a one-click unsubscribe.</span>
    </label>
    <p className="mt-3 text-xs leading-6 dc-muted"><LockKeyhole className="mr-1 inline h-3.5 w-3.5"/> One attempt per Gmail per day. Once started, your timer runs and the challenge cannot be restarted. Email ownership is not verified in this version.</p>
    {error&&<p role="alert" className="mt-3 dc-error rounded-lg p-3 text-sm">{error}</p>}
    <button type="submit" disabled={loading} className="dc-primary mt-5 w-full">
     {loading?"Preparing mission…":"START TODAY'S CHALLENGE"} <ArrowRight className="h-4 w-4"/>
    </button>
   </form>
  </div>:result?<div className="dc-result">
   <p className="dc-eyebrow">MISSION {result.expired?"TIMED OUT":"COMPLETE"}</p>
   <h2 className="mt-2 font-serif text-3xl font-bold dc-ink">Your clinical score</h2>
   <ScoreRing score={result.score}/>
   <p className="text-sm font-semibold dc-ink">{result.correctCount} of {result.total} questions correct</p>
   <p className="mx-auto mt-3 max-w-md text-sm leading-7 dc-muted">{result.expired?"The challenge window expired, so today's competitive score is zero. You can still review the clinical explanations.":motivational[result.score>=80?2:result.score>=40?1:0]}</p>
   
   {!result.expired && (
     <ShareScoreButtons score={result.score} correctCount={result.correctCount} total={result.total} />
   )}
   {!result.expired && <ResultExtras xp={10+result.correctCount*5}/>}

   {(()=>{
    const missed=active.questions.map(q=>({q,e:result.explanations.find(x=>x.id===q.id)})).filter(({q,e})=>e&&selected[q.id]!==e.correctValue&&e.href);
    if(!missed.length)return null;
    return <div className="dc-gap-panel" data-pna-daily-gaps="v1">
     <p className="dc-gap-title">Fix your gaps · {missed.length} concept{missed.length>1?"s":""} to revisit</p>
     <p className="dc-gap-sub">Open each lesson, read it once, and the same question will be easy next time.</p>
     {missed.map(({q,e})=><a key={q.id} href={e!.href} className="dc-gap-item">
      <span className="dc-gap-q">{q.question}</span>
      <span className="dc-gap-link">Learn this concept: {e!.linkTitle||"Open the lesson"} →</span>
     </a>)}
    </div>;
   })()}
   <div className="mt-6 flex flex-wrap justify-center gap-3">
    <button className="dc-primary" type="button" onClick={replayReview}>{reviewOpen?"Hide answers":"Review all answers"} <ChevronDown className="h-4 w-4"/></button>
    <a href="#full-leaderboard" className="dc-secondary">View my competition <Trophy className="h-4 w-4"/></a>
   </div>
   {reviewOpen&&<div className="mt-6 space-y-3 text-left">
    {active.questions.map((q,i)=>{
     const explanation=result.explanations.find(x=>x.id===q.id);
     const matched=selected[q.id]===explanation?.correctValue;
     return <div key={q.id} className="dc-review-item">
      <p className="mb-1 text-xs font-bold uppercase tracking-wider dc-accent">QUESTION {i+1} · {matched?"ANSWERED CORRECTLY":"LEARNING OPPORTUNITY"}</p>
      <h3 className="text-sm font-bold leading-6 dc-ink">{q.question}</h3>
      <p className="mt-2 text-sm leading-6 dc-muted"><strong>Correct answer:</strong> {q.options.find(o=>o.value===explanation?.correctValue)?.label}</p>
      <p className="mt-2 text-sm leading-7 dc-muted">{explanation?.explanation}</p>
      {!matched&&explanation?.href&&<a href={explanation.href} className="dc-gap-link mt-3 inline-block">Learn this concept: {explanation.linkTitle||"Open the lesson"} →</a>}
     </div>;
    })}
   </div>}
   <p className="mt-6 text-xs dc-muted">A fresh question set unlocks at midnight Pakistan time. Your monthly and yearly points are retained.</p>
   <ContinueLearning />
  </div>:<div className="dc-question-panel">
   <div className="dc-live-banner" role="status"><span className="dc-live-dot"/> Challenge started — select one answer before time runs out.</div>
   <div className="dc-live-head flex flex-wrap items-center justify-between gap-3">
    <span className="dc-mission-stamp"><Sparkles className="h-4 w-4"/> LIVE MISSION</span>
    <TimerRing seconds={seconds} total={active.timePerQuestionSeconds}/>
   </div>
   <div className="mt-5 flex gap-1.5" aria-label={"Question "+(step+1)+" of "+active.questions.length}>
    {active.questions.map((_,i)=><div key={i} className={"dc-progress-segment "+(i<=step?"dc-progress-on":"")}/>)}
   </div>
   <div className="mt-2 h-1 overflow-hidden rounded-full dc-track"><div className="h-full rounded-full dc-fill transition-[width] duration-200" style={{width:Math.max(0,seconds/active.timePerQuestionSeconds*100)+"%"}}/></div>
   <div className="mt-7">
    <p className="dc-eyebrow">QUESTION {String(step+1).padStart(2,"0")} / {String(active.questions.length).padStart(2,"0")} · {current?.topic}</p>
    <h2 ref={questionTitleRef} tabIndex={-1} className="dc-question-title mt-3 font-serif text-2xl font-bold leading-snug dc-ink sm:text-3xl">{current?.question}</h2>
   </div>
   <div className="mt-7 space-y-3">
    {current?.options.map((option)=><button type="button" key={option.value} onClick={()=>pick(option.value)}
     className={"dc-option "+(currentSelection===option.value?"dc-option-selected":"")}>
     <span className="dc-option-letter">{option.value}</span>
     <span className="flex-1 text-left text-sm font-medium leading-6">{option.label}</span>
     {currentSelection===option.value&&<CheckCircle2 className="h-5 w-5 shrink-0 dc-accent"/>}
    </button>)}
   </div>
   {error&&<p role="alert" className="mt-4 dc-error rounded-lg p-3 text-sm">{error}</p>}
   <div className="dc-action-row mt-7 flex flex-wrap items-center justify-between gap-3 border-t dc-rule pt-5">
    <p className="text-xs dc-muted"><ShieldCheck className="mr-1 inline h-4 w-4 dc-accent"/> Answer is locked after advancing.</p>
    <button className="dc-primary" type="button" disabled={loading} onClick={()=>void advance()}>
     {loading?"Saving score…":step===active.questions.length-1?"Finish mission":"Next question"} <ArrowRight className="h-4 w-4"/>
    </button>
   </div>
  </div>}
 </div>;
}
