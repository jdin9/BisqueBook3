/** Ages: members give their birthday (13 and up); 18+ projects are for adults who ask to see them. */

export const MIN_AGE = 13;
export const ADULT_AGE = 18;

/** Whole years old on `today` for a birthday written YYYY-MM-DD, or null if it isn't a real date. */
export function ageOn(birth: string, today = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d || y < 1900) return null;
  let age = today.getUTCFullYear() - y;
  if (today.getUTCMonth() + 1 < mo || (today.getUTCMonth() + 1 === mo && today.getUTCDate() < d)) age--;
  return age < 0 ? null : age;
}

/** A problem with the birthday given, or null when it's fine. */
export function birthdayError(birth: string): string | null {
  if (!birth) return "Enter your birthday.";
  const age = ageOn(birth);
  if (age === null || age > 120) return "That birthday doesn't look right.";
  if (age < MIN_AGE) return `You need to be ${MIN_AGE} or older to join the Mudroom.`;
  return null;
}
