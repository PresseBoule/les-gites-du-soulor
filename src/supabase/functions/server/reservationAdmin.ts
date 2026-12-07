import { TABLES, GITE_NAMES, keyIsValid, active, dateKey, applyAction, presentReservation, reservationFingerprint, adminReservationRecord } from '../../../lib/reservationModel.mjs';
import { digest } from './security.mjs';
import { DEFAULT_BOOKING_RULES } from '../../../lib/bookingRules.mjs';
export function mountReservationAdmin(app, { prefix, db, authorized, fetchBlocks, readRules = async () => DEFAULT_BOOKING_RULES }) {
  async function readAll(kind) {
    const records=[];let expected;
    for(let offset=0;offset<50000;offset+=500) {
      const {data,error,count}=await db().from(TABLES[kind]).select('key,value',{count:'exact'}).like('key','booking:%').order('key').range(offset,offset+499);
      if(error||!Array.isArray(data)||count===null||expected!==undefined&&count!==expected)throw Error('Lecture incomplète des réservations. Actualisez la liste.');
      expected=count;records.push(...data);if(records.length===count)return records;
      if(data.length!==500)throw Error('Liste incomplète des réservations.');
    }
    throw Error('La liste dépasse la limite de chargement.');
  }
  const denied=c=>c.json({success:false,message:'Reconnectez-vous pour gérer les réservations.'},401);
  async function checkExternal(gite, booking) {
    const blocks=await fetchBlocks(gite), start=dateKey(booking.startDate), end=dateKey(booking.endDate);
    if(!start||!end||end<=start)throw Error('Dates invalides');
    return blocks.some(block=>dateKey(block.startDate)<end&&dateKey(block.endDate)>start);
  }
  async function checkWellnessLimit(booking, excludeKey = null) {
    if(booking.manualBlock||!booking.gite||!active(booking))return false;
    const rows=await readAll('wellness');
    return rows.filter(row=>row.key!==excludeKey&&active(row.value)&&!row.value.archivedAt&&!row.value.manualBlock&&row.value.gite===booking.gite&&dateKey(row.value.date)===booking.date).length>=(await readRules()).wellnessDailyHours;
  }
  app.get(`${prefix}/admin/reservations`,async c=>{
    if(!await authorized(c))return denied(c);
    try {
    const [gites,wellness]=await Promise.all([readAll('gite'),readAll('wellness')]);
    const reservations=await Promise.all([...gites.map(row=>({kind:'gite',...row})),...wellness.map(row=>({kind:'wellness',...row}))].map(async row=>presentReservation(row.kind,row.key,row.value,await digest(reservationFingerprint(row.value)))));
    const warnings=[];
    const external=await Promise.all(Object.keys(GITE_NAMES).map(async gite=>{
      try {const blocks=await fetchBlocks(gite);return await Promise.all(blocks.map(async (block,index)=>({id:`airbnb:${gite}:${await digest(JSON.stringify(block))}:${index}`,kind:'gite',source:'airbnb',resource:GITE_NAMES[gite],gite,name:'Blocage importé d’Airbnb',email:'',phone:'',startDate:dateKey(block.startDate),endDate:dateKey(block.endDate),status:'accepted',archivedAt:null,price:null})));}
      catch {warnings.push(`Calendrier Airbnb de ${GITE_NAMES[gite]} indisponible : ses blocages ne peuvent pas être affichés.`);return [];}
    }));
    return c.json({success:true,reservations:[...reservations,...external.flat()],warnings});
    } catch { return c.json({success:false,message:'Impossible de charger toutes les réservations. Actualisez la liste.'},503); }
  });
  app.post(`${prefix}/admin/reservations`,async c=>{
    if(!await authorized(c))return denied(c);
    try {
      const raw=await c.req.text();if(raw.length>3000)return c.json({success:false,message:'Demande trop volumineuse.'},413);
      let body;try{body=JSON.parse(raw);}catch{return c.json({success:false,message:'Demande invalide.'},400);}
      const kind=body.kind;if(!Object.hasOwn(TABLES,kind))return c.json({success:false,message:'Type de réservation inconnu.'},400);
      let booking;try{booking=adminReservationRecord(kind,body,null,null,await readRules());}catch(error){return c.json({success:false,message:error.message},400);}
      const id=`booking:${kind==='gite'?booking.gite+':':''}${crypto.randomUUID()}`;
      booking={...booking,id,status:'accepted',createdAt:new Date().toISOString()};
      if(kind==='gite') {
        try {if(await checkExternal(booking.gite,booking))return c.json({success:false,message:'Ces dates sont bloquées sur Airbnb.'},409);}
        catch{return c.json({success:false,message:'Airbnb indisponible : vérification impossible. Aucun blocage créé.'},503);}
      } else if(await checkWellnessLimit(booking))return c.json({success:false,message:'Ce gîte a déjà atteint deux heures ce jour-là.'},409);
      const result=await db().rpc('soulor_write_reservation',{p_kind:kind,p_key:id,p_expected:null,p_booking:booking});
      if(result.error)throw result.error;
      if(!result.data?.success)return c.json({success:false,message:'Dates ou créneau déjà occupés. Actualisez le calendrier.'},409);
      return c.json({success:true,reservation:presentReservation(kind,id,booking,await digest(reservationFingerprint(booking)))},201);
    }catch{return c.json({success:false,message:'Enregistrement non confirmé. Actualisez avant de réessayer.'},503);}
  });
  app.post(`${prefix}/admin/reservations/:kind/:id`,async c=>{
    if(!await authorized(c))return denied(c);
    try {
    const kind=c.req.param('kind'),id=c.req.param('id');
    if(!Object.hasOwn(TABLES,kind)||!keyIsValid(kind,id))return c.json({success:false,message:'Réservation inconnue.'},404);
    const raw=await c.req.text();if(raw.length>3000)return c.json({success:false,message:'Demande trop volumineuse.'},413);
    let body;try{body=JSON.parse(raw);}catch{return c.json({success:false,message:'Demande invalide.'},400);}
    const {data,error}=await db().from(TABLES[kind]).select('value').eq('key',id).maybeSingle();if(error)throw error;
    const current=data?.value;if(!current)return c.json({success:false,message:'Réservation introuvable.'},404);
    if(body.revision!==await digest(reservationFingerprint(current)))return c.json({success:false,message:'Cette réservation a changé. Actualisez avant de recommencer.'},409);
    let next;try{
      if(body.action==='edit') {
        if(current.archivedAt)throw Error('Restaurez cette réservation avant de la modifier.');
        next=adminReservationRecord(kind,body.changes,current,kind==='gite'?id.split(':')[1]:null,await readRules());
        next.history=[...(Array.isArray(current.history)?current.history:[]).slice(-29),{action:'edit',at:new Date().toISOString()}];
      } else next=applyAction(current,body.action,undefined,kind);
    }catch(error){return c.json({success:false,message:error.message},400);}
    // Confirming or restoring must also respect the external Airbnb calendar.
    if(kind==='gite'&&active(next)&&(body.action==='confirm'||body.action==='edit'||!active(current))) {
      try {
        if(await checkExternal(id.split(':')[1],next))return c.json({success:false,message:'Ces dates sont bloquées sur Airbnb. La réservation n’a pas été modifiée.'},409);
      }catch{return c.json({success:false,message:'Impossible de vérifier Airbnb actuellement. Aucune confirmation ou restauration n’a été appliquée.'},503);}
    }
    if(kind==='wellness'&&active(next)&&(body.action==='edit'||body.action==='restore'||body.action==='confirm')&&await checkWellnessLimit(next,id))return c.json({success:false,message:'Ce gîte a déjà atteint deux heures ce jour-là.'},409);
    const result=await db().rpc('soulor_write_reservation',{p_kind:kind,p_key:id,p_expected:current,p_booking:next});
    if(result.error)throw result.error;
    if(!result.data?.success)return c.json({success:false,message:result.data?.code==='conflict'?'Le créneau ou les dates sont maintenant occupés. Aucune modification appliquée.':'Cette réservation a changé. Actualisez la liste.'},409);
    return c.json({success:true,reservation:presentReservation(kind,id,next,await digest(reservationFingerprint(next)))});
    } catch { return c.json({success:false,message:'Enregistrement non confirmé. Actualisez la liste avant de réessayer.'},503); }
  });
}
