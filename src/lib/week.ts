const MS = 864e5;
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const parse = (s: string) => new Date(`${s}T00:00:00Z`);

export const addDays = (s: string, n: number) => ymd(new Date(parse(s).getTime() + n * MS));
/** Monday of the week containing the given YYYY-MM-DD */
export const mondayOf = (s: string) => addDays(s, -((parse(s).getUTCDay() + 6) % 7));
export const todayIST = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
export const istDay = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
export const istTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
export const dayLabel = (s: string) =>
  parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const rangeLabel = (start: string, end: string) => {
  const f = (s: string, withYear: boolean) =>
    parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'UTC' });
  return `${f(start, false)} - ${f(end, true)}`;
};
