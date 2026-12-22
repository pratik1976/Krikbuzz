export const isLegal = (b) => b.extra_type !== 'wide' && b.extra_type !== 'noball';

export function scorecard(balls) {
  let runs = 0, wickets = 0, legal = 0;
  for (const b of balls) {
    runs += b.runs + b.extras;
    if (b.wicket) wickets++;
    if (isLegal(b)) legal++;
  }
  return {
    runs, wickets, legal,
    overs: `${Math.floor(legal / 6)}.${legal % 6}`,
    runRate: legal ? Number(((runs * 6) / legal).toFixed(2)) : 0,
  };
}