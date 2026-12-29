import type { LiveChange } from './types';
import { istDay } from './week';

export const prettyName = (u: string) => u.replace(/[._\-]+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase()) || u;

export const stamp = (iso: string) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '-';
export const stampFull = (iso: string) =>
  iso
    ? `${new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} IST`
    : '-';

export const fmtLead = (min: number | null) => {
  if (min === null) return '-';
  if (min < 1) return 'under a minute';
  if (min < 90) return `${min} min`;
  if (min < 48 * 60) return `${Math.floor(min / 60)}h ${min % 60}m`;
  return `${Math.round(min / 1440)} days`;
};

export const FLAG_INFO: Record<string, [string, string]> = {
  problem_reported: ['Problem reported', 'A later comment mentions a problem (for example broken, 404 or not showing).'],
  generation_unconfirmed: ['Generation not confirmed', 'The request asked for generation, but the deployer’s reply does not mention it.'],
  slow: ['Slow', 'The upload took, or has been waiting, more than 24 hours.'],
  redeploy: ['Re-deployed', 'Another deployment on this ticket came before this one.'],
  fix: ['Fix', 'Requested after a problem was reported on the previous deployment.'],
  no_request_text: ['No upload text', 'The ticket was handed over without a “please upload” comment.'],
  dev_link: ['Dev link only', 'The reply points to a dev page, so this is probably not live.'],
  taken_back: ['Taken back', 'The ticket was moved away by someone other than the deployer.'],
  passed_on: ['Passed on', 'The deployer passed the ticket to another deployer.'],
  front_end_update: ['Front-end update', 'Updated by the front-end developer directly, with no upload request. Please confirm.'],
};
export const flagsOf = (c: LiveChange) => c.flags.split(',').map((f) => f.trim()).filter(Boolean);

export type Group = 'going' | 'live' | 'attention' | 'ignored';

/** Your own decision always wins over the automatic label. */
export function groupOf(c: LiveChange): Group {
  const d = c.review?.decision;
  if (d === 'not_live') return 'ignored';
  if (d === 'problem') return 'attention';
  if (d === 'confirmed_live' || d === 'verified') return 'live';
  if (c.status === 'requested') return 'going';
  if (c.status === 'not_live' || c.status === 'passed_on') return 'ignored';
  if (c.status === 'unclear') return 'attention';
  const f = flagsOf(c);
  return f.includes('problem_reported') || f.includes('generation_unconfirmed') ? 'attention' : 'live';
}
export const wentLive = (c: LiveChange) => {
  const d = c.review?.decision;
  return d === 'not_live' ? false : d ? true : c.status === 'live';
};

export const whenOf = (c: LiveChange) => c.liveAt || c.requestedAt;
export const dayOf = (c: LiveChange) => (whenOf(c) ? istDay(whenOf(c)) : 'unknown');

export const GROUP_STYLE: Record<Group, { label: string; cls: string }> = {
  going: { label: 'Going live', cls: 'bg-[#fff1d6] text-[#7a4a00]' },
  live: { label: 'Live', cls: 'bg-lime text-ink' },
  attention: { label: 'Needs attention', cls: 'bg-[#ffd9cc] text-[#8a2a0c]' },
  ignored: { label: 'Not live', cls: 'bg-surface-2 text-muted' },
};
export const DECISION_LABEL: Record<string, string> = {
  confirmed_live: 'You confirmed it went live',
  not_live: 'You marked it as not live',
  problem: 'You marked it as a problem',
  verified: 'You verified it is working',
};
