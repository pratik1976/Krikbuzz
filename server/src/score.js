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

export const BUCKETS = ['0-5', '6-10', '11+'];
export const bucketOf = (runs) => (runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+');
export const pointsFor = (predicted, actual) => {
  const gap = Math.abs(BUCKETS.indexOf(predicted) - BUCKETS.indexOf(actual));
  return gap === 0 ? 10 : gap === 1 ? 3 : 0;
};