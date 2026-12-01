export const DEFAULT_BOOKING_RULES = {
  minNights: 1,
  maxNights: 366,
  wellnessDailyHours: 2,
  wellnessHours: [12,13,14,15,16,17,18,19,20,21,22,23,0,1],
};

export function validateBookingRules(rules) {
  if (!rules || typeof rules !== 'object' || Array.isArray(rules) || Object.keys(rules).sort().join(',') !== Object.keys(DEFAULT_BOOKING_RULES).sort().join(',')) throw Error('Règles de réservation invalides');
  if (!Number.isInteger(rules.minNights) || rules.minNights < 1 || rules.minNights > 366 || !Number.isInteger(rules.maxNights) || rules.maxNights < rules.minNights || rules.maxNights > 366) throw Error('Durée des séjours invalide');
  if (!Array.isArray(rules.wellnessHours) || rules.wellnessHours.length < 1 || rules.wellnessHours.length > 24 || new Set(rules.wellnessHours).size !== rules.wellnessHours.length || rules.wellnessHours.some(hour => !Number.isInteger(hour) || hour < 0 || hour > 23)) throw Error('Créneaux bien-être invalides');
  if (!Number.isInteger(rules.wellnessDailyHours) || rules.wellnessDailyHours < 1 || rules.wellnessDailyHours > rules.wellnessHours.length) throw Error('Limite quotidienne bien-être invalide');
  return rules;
}
