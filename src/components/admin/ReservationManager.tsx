import { useCallback, useEffect, useState } from 'react';
import { useAdmin } from '../../contexts/AdminContext';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { ReservationEditor, type ReservationDraft } from './ReservationEditor';
type Reservation = { id:string; kind:string; source:string; resource:string; gite:string|null; manualBlock?:boolean; name:string; email:string; phone:string; startDate:string|null; endDate:string|null; hour:number|null; price:number|null; status:string; archivedAt:string|null; revision?:string };
const statuses = { pending:'En attente', accepted:'Confirmée', cancelled:'Annulée', rejected:'Refusée', legacy:'Réservation existante' };
const actions = { confirm:'Confirmer', pending:'Mettre en attente', cancel:'Annuler la réservation', reject:'Refuser', archive:'Supprimer', restore:'Restaurer' };
const day = (date:string|null) => date ? new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')) : 'Date à vérifier';
export function ReservationManager({close}:{close:()=>void}) {
  const {reservationRequest} = useAdmin();
  const [confirmation,setConfirmation]=useState<{row:Reservation;action:keyof typeof actions}|null>(null);
  const [rows,setRows]=useState<Reservation[]>([]),[warnings,setWarnings]=useState<string[]>([]),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[resource,setResource]=useState(''),[status,setStatus]=useState(''),[trash,setTrash]=useState(false);
  const [editor,setEditor]=useState<{row?:Reservation;draft:ReservationDraft}|null>(null);
  const load=useCallback(async()=>{setLoading(true);setError('');try{const data=await reservationRequest();setRows(data.reservations);setWarnings(data.warnings||[]);}catch(e){setError((e as Error).message);}finally{setLoading(false);}},[reservationRequest]);
  useEffect(()=>{void load();},[load]);
  async function act(row:Reservation,action:keyof typeof actions) {
    setConfirmation(null);setBusy(true);setError('');setMessage('');
    try{const data=await reservationRequest(`/${row.kind}/${encodeURIComponent(row.id)}`,{method:'POST',body:JSON.stringify({action,revision:row.revision})});setRows(old=>old.map(item=>item.id===row.id&&item.kind===row.kind?data.reservation:item));setMessage('Modification enregistrée. Le calendrier utilise ce nouveau statut.');}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  const emptyDraft = (kind:'gite'|'wellness',manualBlock:boolean):ReservationDraft => ({kind,gite:'',manualBlock,startDate:'',endDate:'',date:'',hour:12,customerName:'',customerEmail:'',customerPhone:'',clientName:'',clientEmail:''});
  const edit = (row:Reservation) => setEditor({row,draft:{...emptyDraft(row.kind as 'gite'|'wellness',!!row.manualBlock),gite:row.gite||'',startDate:row.kind==='gite'?row.startDate||'':'',endDate:row.endDate||'',date:row.kind==='wellness'?row.startDate||'':'',hour:row.hour??12,customerName:row.name,customerEmail:row.email,customerPhone:row.phone,clientName:row.name,clientEmail:row.email}});
  async function saveEditor(draft:ReservationDraft) {
    setBusy(true);setError('');setMessage('');
    try {
      const path=editor?.row?`/${editor.row.kind}/${encodeURIComponent(editor.row.id)}`:'';
      await reservationRequest(path,{method:'POST',body:JSON.stringify(editor?.row?{action:'edit',revision:editor.row.revision,changes:draft}:draft)});
      setEditor(null);await load();setMessage('Calendrier mis à jour. Aucun email automatique n’a été envoyé.');
    }catch(error){setError((error as Error).message);}finally{setBusy(false);}
  }
  const shown=rows.filter(row=>!!row.archivedAt===trash&&(!resource||row.resource===resource)&&(!status||row.status===status)&&`${row.name} ${row.email} ${row.phone} ${row.resource} ${row.startDate}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())).sort((a,b)=>(b.startDate||'').localeCompare(a.startDate||'')||(a.hour??0)-(b.hour??0));
  const occupiedSlots = new Map<string,number>();
  for(const row of rows)if(row.kind==='wellness'&&!row.archivedAt&&!['cancelled','rejected'].includes(row.status)){const key=`${row.startDate}:${row.hour}`;occupiedSlots.set(key,(occupiedSlots.get(key)||0)+1);}
  return <Dialog open onOpenChange={open=>{if(!open&&!busy)close();}}><DialogContent className="cms-dialog reservations-dialog"><DialogTitle>Gestion des réservations</DialogTitle><DialogDescription>Les actions sont enregistrées immédiatement. Aucun clic sur « Publier » n’est nécessaire. Les blocages Airbnb se gèrent sur Airbnb.</DialogDescription>
    <div className="reservation-filters"><label>Rechercher<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Client, email, date…" /></label><label>Hébergement ou service<select value={resource} onChange={e=>setResource(e.target.value)}><option value="">Tous</option>{[...new Set(rows.map(row=>row.resource))].sort().map(name=><option key={name}>{name}</option>)}</select></label><label>Statut<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">Tous</option>{Object.entries(statuses).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label><input type="checkbox" checked={trash} onChange={e=>setTrash(e.target.checked)} /> Corbeille</label><button disabled={loading||busy} onClick={()=>void load()}>Actualiser</button></div>
    <div className="cms-actions"><button onClick={()=>setEditor({draft:emptyDraft('gite',false)})}>Ajouter une réservation gîte</button><button onClick={()=>setEditor({draft:emptyDraft('gite',true)})}>Bloquer des dates gîte</button><button onClick={()=>setEditor({draft:emptyDraft('wellness',false)})}>Ajouter un créneau bien-être</button><button onClick={()=>setEditor({draft:emptyDraft('wellness',true)})}>Bloquer un créneau bien-être</button></div>
    {editor&&<ReservationEditor key={editor.row?.id || `${editor.draft.kind}-${editor.draft.manualBlock}`} initial={editor.draft} busy={busy} onSave={saveEditor} onCancel={()=>setEditor(null)} />}
    {confirmation&&<div className="reservation-confirmation" role="alert"><strong>{actions[confirmation.action]} — {confirmation.row.name||confirmation.row.resource} ?</strong><p>{confirmation.action==='archive'?'La réservation sera placée dans la corbeille. Les dates seront libérées si aucune autre réservation ne les occupe.':['cancel','reject'].includes(confirmation.action)?'Les dates seront libérées si aucune autre réservation ne les occupe.':confirmation.action==='restore'?'La restauration sera refusée si les dates sont occupées.':'Les réservations en attente et confirmées bloquent le calendrier.'} Aucun email ne sera envoyé automatiquement.</p><div className="cms-actions"><button onClick={()=>void act(confirmation.row,confirmation.action)} disabled={busy}>Oui, {actions[confirmation.action].toLocaleLowerCase()}</button><button onClick={()=>setConfirmation(null)} disabled={busy}>Garder la réservation</button></div></div>}
    {warnings.map(text=><p role="alert" key={text}>{text}</p>)}{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
    <p>Une demande de gîte en attente bloque déjà ses dates. Bain nordique et sauna sont réservés ensemble.</p>
    {loading?<p role="status">Chargement des réservations…</p>:<><p>{shown.length} réservation(s){trash?' dans la corbeille':''}</p><div className="reservation-list">{shown.map(row=><article className="reservation-card" key={`${row.kind}:${row.id}`}><div><strong>{row.resource}</strong><span className="reservation-status">{row.archivedAt?'Corbeille':statuses[row.status]||'Statut à vérifier'}{row.source==='airbnb'?' · Airbnb':row.manualBlock?' · Blocage manuel':''}</span></div><p>{day(row.startDate)}{row.endDate?` → ${day(row.endDate)} (départ)`:row.hour!==null?` · ${row.hour}h00 – ${(row.hour+1)%24}h00`:''}</p><p>{row.name||'Nom non renseigné'}{row.email&&<> · <a href={`mailto:${row.email}`}>{row.email}</a></>}{row.phone&&<> · <a href={`tel:${row.phone}`}>{row.phone}</a></>}{row.price!==null&&` · ${row.price.toLocaleString('fr-FR')} € enregistrés`}</p>
    {row.kind==='wellness'&&(occupiedSlots.get(`${row.startDate}:${row.hour}`)||0)>1&&<p role="alert">Plusieurs réservations occupent ce créneau. L’annulation d’une seule ne suffit pas à le libérer.</p>}
    {row.source==='airbnb'?<p>Lecture seule — modification sur Airbnb.</p>:<div className="cms-actions">{!row.archivedAt&&<button disabled={busy||loading} onClick={()=>edit(row)}>Modifier</button>}{(row.archivedAt?['restore']:['confirm','pending','cancel','reject','archive']).filter(action=>action==='archive'||action==='restore'||({confirm:'accepted',pending:'pending',cancel:'cancelled',reject:'rejected'}[action]!==row.status)).map(action=><button key={action} disabled={busy||loading} onClick={()=>setConfirmation({row,action:action as keyof typeof actions})}>{actions[action]}</button>)}</div>}</article>)}{!shown.length&&<p>Aucune réservation correspondant aux filtres.</p>}</div></>}
  </DialogContent></Dialog>;
}
