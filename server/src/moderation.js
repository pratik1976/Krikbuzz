const BLOCKED = ['fuck', 'shit', 'bitch', 'bastard', 'asshole', 'cunt', 'madarchod', 'behenchod',
  'bhenchod', 'chutiya', 'bhosd', 'gandu', 'harami', 'kutta', 'kamina'];
const LEET = { '@': 'a', 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', $: 's', '!': 'i' };

export function localCheck(text) {
  const words = text.toLowerCase()
    .replace(/[@01345$!]/g, (c) => LEET[c])
    .split(/[^a-z]+/);
  const bad = words.some((w) => BLOCKED.some((b) => w.startsWith(b)));
  return bad ? { allowed: false, reason: 'abusive language' } : { allowed: true };
}

export async function moderate(text) {
  return localCheck(text); // the AI check is added in the next step
}