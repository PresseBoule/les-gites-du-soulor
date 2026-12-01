import { useState } from 'react';
import { GITE_NAMES, WELLNESS_HOURS } from '../../lib/reservationModel.mjs';
import { useAdmin } from '../../contexts/AdminContext';

export type ReservationDraft = {
  kind: 'gite' | 'wellness'; gite: string; manualBlock: boolean;
  startDate: string; endDate: string; date: string; hour: number;
  customerName: string; customerEmail: string; customerPhone: string;
  clientName: string; clientEmail: string;
};

export function ReservationEditor({ initial, onSave, onCancel, busy }: {
  initial: ReservationDraft; onSave: (draft: ReservationDraft) => Promise<void>; onCancel: () => void; busy: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  const { content } = useAdmin();
  const wellnessHours: number[] = content.bookingRules?.wellnessHours || WELLNESS_HOURS;
  const availableHours = wellnessHours.includes(draft.hour) ? wellnessHours : [draft.hour, ...wellnessHours];
  const set = (key: keyof ReservationDraft, value: string | number) => setDraft(previous => ({ ...previous, [key]: value }));
  return <form className="reservation-editor" onSubmit={event => { event.preventDefault(); void onSave(draft); }}>
    <h3>{initial.manualBlock ? 'Blocage manuel' : 'Réservation'} — {initial.kind === 'gite' ? 'gîte' : 'bain nordique et sauna'}</h3>
    <p>Les changements sont enregistrés immédiatement dans le calendrier. Aucun email automatique n’est envoyé.</p>
    <div className="reservation-editor-grid">
      {(initial.kind === 'gite' || !initial.manualBlock) && <label>Gîte<select value={draft.gite} disabled={initial.kind === 'gite' && Boolean(initial.startDate)} onChange={event => set('gite', event.target.value)} required><option value="">Sélectionnez un gîte</option>{Object.entries(GITE_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>}
      {initial.kind === 'gite' ? <>
        <label>Arrivée<input type="date" required value={draft.startDate} onChange={event => set('startDate', event.target.value)} /></label>
        <label>Départ (non compris)<input type="date" required value={draft.endDate} onChange={event => set('endDate', event.target.value)} /></label>
      </> : <>
        <label>Date<input type="date" required value={draft.date} onChange={event => set('date', event.target.value)} /></label>
        <label>Créneau<select value={draft.hour} onChange={event => set('hour', Number(event.target.value))}>{availableHours.map(hour => <option key={hour} value={hour}>{hour} h – {(hour + 1) % 24} h</option>)}</select></label>
      </>}
      {!initial.manualBlock && <>
        <label>Nom<input maxLength={120} value={initial.kind === 'gite' ? draft.customerName : draft.clientName} onChange={event => set(initial.kind === 'gite' ? 'customerName' : 'clientName', event.target.value)} /></label>
        <label>Email<input type="email" maxLength={254} value={initial.kind === 'gite' ? draft.customerEmail : draft.clientEmail} onChange={event => set(initial.kind === 'gite' ? 'customerEmail' : 'clientEmail', event.target.value)} /></label>
        {initial.kind === 'gite' && <label>Téléphone<input maxLength={30} value={draft.customerPhone} onChange={event => set('customerPhone', event.target.value)} /></label>}
      </>}
    </div>
    <div className="cms-actions"><button type="submit" disabled={busy}>Enregistrer</button><button type="button" disabled={busy} onClick={onCancel}>Annuler</button></div>
  </form>;
}
