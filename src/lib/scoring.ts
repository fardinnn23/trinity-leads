import { BuyingSignals, SIGNAL_DEFS } from './constants';

export function computeLeadScore(signals: BuyingSignals = {}) {
  let raw = 0;
  const reasons: string[] = [];
  for (const def of SIGNAL_DEFS) {
    if (signals[def.key]) {
      raw += def.weight;
      reasons.push(def.short);
    }
  }
  const score = Math.max(1, Math.min(10, Math.round(raw)));
  const reasonLine = reasons.length > 0 ? reasons.slice(0, 3).join(' • ') : 'Ready for review';
  return { score, reasonLine };
}
