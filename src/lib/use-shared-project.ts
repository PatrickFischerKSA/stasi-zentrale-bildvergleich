import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { createDefaultState, normalizeState, type TemplateState } from './comparison-store';
import { api, editToken } from './online';
import { mergeChanges } from './merge';
import { syncDelay } from './sync-schedule';
type Snapshot={revision:number;state:TemplateState;updatedAt:string};
type Conflict={remote:Snapshot;ancestor:TemplateState;paths:string[]};
export function useSharedProject(){
 const [state,render]=useState<TemplateState>(createDefaultState), current=useRef(state), base=useRef<Snapshot|null>(null),busy=useRef(false),stop=useRef(false);
 const [loaded,setLoaded]=useState(false),[canEdit,setCanEdit]=useState(false),[status,setStatus]=useState('Verbindung wird hergestellt …'),[error,setError]=useState(''),[conflict,setConflict]=useState<Conflict|null>(null);
 const editor=useRef(false), conflictRef=useRef<Conflict|null>(null), nextSync=useRef(0), failures=useRef(0), fallbackLoaded=useRef(false);
 const apply=(next:TemplateState)=>{current.current=next;render(next);};
 const setState:Dispatch<SetStateAction<TemplateState>>=useCallback(next=>{if(!editor.current)return;const value=typeof next==='function'?next(current.current):next;current.current=value;render(value);nextSync.current=Math.min(nextSync.current,Date.now()+800);setStatus('Änderungen werden gespeichert …');},[]);
 const sync=useCallback(async()=>{
  if(busy.current||conflictRef.current)return;busy.current=true;
  try{
   if(editToken()&&!editor.current){try{await api('/api/auth');editor.current=true;setCanEdit(true);}catch(e){if((e as {status?:number}).status!==401)throw e;}}
   const raw=await (await api('/api/state')).json(); if(stop.current)return;
   const remote:Snapshot={...raw,state:normalizeState(raw.state)};
   if(!base.current){base.current=remote;apply(remote.state);setLoaded(true);}
   else if(!editor.current){base.current=remote;apply(remote.state);}
   else {
    const result=mergeChanges(base.current.state,current.current,remote.state);
    if(result.conflicts.length){const c={remote,ancestor:base.current.state,paths:result.conflicts};conflictRef.current=c;setConflict(c);setStatus('Gleichzeitige Änderungen – Entscheidung nötig');return;}
    base.current=remote;apply(result.value);
   }
   if(editor.current && JSON.stringify(current.current)!==JSON.stringify(remote.state)){
    const sent=current.current;
    const saved=await (await api('/api/state',{method:'PUT',body:JSON.stringify({revision:remote.revision,state:sent})})).json();
    if(stop.current)return;
    base.current={...saved,state:sent};setStatus(JSON.stringify(sent)===JSON.stringify(current.current)?'Online gespeichert':'Änderungen werden gespeichert …');
   }else setStatus('Gemeinsame Version · aktuell');
   failures.current=0;setError('');
  }catch(e){if((e as {status?:number}).status===409){setStatus('Änderungen werden abgeglichen …');}else{
   failures.current++;
   if(!base.current&&!fallbackLoaded.current){
    try{const response=await fetch('./published-state.json');if(!response.ok)throw new Error('Leseversion nicht verfügbar');const saved:Snapshot=await response.json();if(stop.current)return;apply(normalizeState(saved.state));fallbackLoaded.current=true;setLoaded(true);editor.current=false;setCanEdit(false);}catch{/* Keep the retry screen if neither source is available. */}
   }
   setStatus(fallbackLoaded.current&&!base.current?'Veröffentlichte Leseversion':'Nicht gespeichert · erneut versuchen');
   setError(fallbackLoaded.current&&!base.current?'Der gemeinsame Speicher ist vorübergehend nicht erreichbar. Die veröffentlichte Version bleibt lesbar; Bearbeiten und Online-Speichern sind erst nach Wiederherstellung möglich.':(e as Error).message);
  }}
  finally{const dirty=editor.current&&base.current&&JSON.stringify(current.current)!==JSON.stringify(base.current.state);nextSync.current=Date.now()+(dirty&&!failures.current?800:syncDelay(editor.current,failures.current));busy.current=false;}
 },[]);
 useEffect(()=>{
  stop.current=false;
  void sync();
  const timer=setInterval(()=>{if((!document.hidden||(editor.current&&base.current&&JSON.stringify(current.current)!==JSON.stringify(base.current.state)))&&Date.now()>=nextSync.current)void sync();},1000);const onFocus=()=>{if(Date.now()>=nextSync.current)void sync();};window.addEventListener('focus',onFocus);
  const unload=(e:BeforeUnloadEvent)=>{if(base.current && JSON.stringify(current.current)!==JSON.stringify(base.current.state)){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',unload);
  return()=>{stop.current=true;clearInterval(timer);window.removeEventListener('focus',onFocus);window.removeEventListener('beforeunload',unload);};
 },[sync]);
 const resolve=(choice:'remote'|'local')=>{const c=conflictRef.current;if(!c)return;const merged=mergeChanges(c.ancestor,current.current,c.remote.state).value;base.current=c.remote;apply(choice==='remote'?c.remote.state:merged);conflictRef.current=null;setConflict(null);void sync();};
 return {state,setState,loaded,canEdit,status,error,conflict,resolve,sync};
}
