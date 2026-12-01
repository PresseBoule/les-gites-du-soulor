import { useAdmin } from '../../contexts/AdminContext';
import { DEFAULT_BOOKING_RULES } from '../../lib/bookingRules.mjs';

export function BookingRulesEditor() {
  const { content, updateContent } = useAdmin();
  const rules = content.bookingRules || DEFAULT_BOOKING_RULES;
  const change = (key: 'minNights' | 'maxNights' | 'wellnessDailyHours', value: string) => void updateContent(`bookingRules.${key}`, Number(value));
  const toggleHour = (hour: number) => void updateContent('bookingRules.wellnessHours', rules.wellnessHours.includes(hour) ? rules.wellnessHours.filter(item => item !== hour) : [...rules.wellnessHours, hour].sort((a,b) => a-b));
  return <div>
    <p>Ces paramètres s’appliquent aux nouvelles demandes. Ils ne modifient aucune réservation existante. Les tarifs et saisons se changent dans « Textes et photos » et « Périodes tarifaires ».</p>
    <label className="cms-label">Nuits minimum par séjour<input type="number" min="1" max="366" value={rules.minNights} onChange={event => change('minNights', event.target.value)} /></label>
    <label className="cms-label">Nuits maximum par séjour<input type="number" min="1" max="366" value={rules.maxNights} onChange={event => change('maxNights', event.target.value)} /></label>
    <label className="cms-label">Heures maximum par jour et par gîte pour le bain et le sauna<input type="number" min="1" max="24" value={rules.wellnessDailyHours} onChange={event => change('wellnessDailyHours', event.target.value)} /></label>
    <fieldset className="cms-image-row"><legend>Créneaux d’une heure proposés pour le bain et le sauna</legend><div className="booking-hour-grid">{Array.from({length:24},(_,hour)=><label key={hour}><input type="checkbox" checked={rules.wellnessHours.includes(hour)} onChange={()=>toggleHour(hour)} /> {hour} h – {(hour+1)%24} h</label>)}</div></fieldset>
    <p>Le contrôle des disponibilités et de la limite quotidienne se fait sur le serveur avant l’enregistrement. Cliquez sur « Publier » pour appliquer ces réglages aux visiteurs.</p>
  </div>;
}
