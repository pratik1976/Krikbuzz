import Redis from 'ioredis';
import { randomUUID } from 'node:crypto';
import { events } from './events.js';
import { presence } from './presence.js';

export const INSTANCE = randomUUID();
export const redisOn = Boolean(process.env.REDIS_URL);

const CHANNEL = 'krikbuzz:events';
const LOCK = 'krikbuzz:leader';
const LEASE_MS = 10_000;
const RENEW = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], ARGV[2]) else return 0 end`;

let pub = null;
let leader = !redisOn; // with no Redis there is only one instance, so it leads
export const isLeader = () => leader;

// Delivers an event to this instance at once, and to the other instances through Redis
export function publish(type, payload) {
  events.emit(type, payload);
  pub?.publish(CHANNEL, JSON.stringify({ from: INSTANCE, type, payload }))
    .catch((e) => console.error('Redis publish failed:', e.message));
}

export function startBus() {
  if (!redisOn) return console.log('Redis not configured: running as a single instance');

  const quiet = (name) => {
    let warned = false;
    return (e) => { if (!warned) { warned = true; console.warn(`Redis ${name}:`, e.message); } };
  };
  pub = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1 });
  const sub = new Redis(process.env.REDIS_URL);
  pub.on('error', quiet('publisher'));
  sub.on('error', quiet('subscriber'));
  sub.subscribe(CHANNEL).catch(quiet('subscribe'));

  sub.on('message', (channel, raw) => {
    try {
      const m = JSON.parse(raw);
      if (m.from === INSTANCE) return; // already delivered locally
      if (m.type === 'presence') {
        if (m.payload.active) presence.remote.add(m.from);
        else presence.remote.delete(m.from);
      } else {
        events.emit(m.type, m.payload);
      }
    } catch (e) { console.error('Bad Redis message:', e.message); }
  });

  // Leader lease: whoever holds the key runs the simulator, AI and push
  const tick = async () => {
    const was = leader;
    try {
      leader = leader
        ? (await pub.eval(RENEW, 1, LOCK, INSTANCE, LEASE_MS)) === 1
        : (await pub.set(LOCK, INSTANCE, 'PX', LEASE_MS, 'NX')) === 'OK';
    } catch { leader = false; }
    if (leader !== was) {
      console.log(leader ? `Instance ${INSTANCE.slice(0, 8)} is now the leader` : 'This instance is no longer the leader');
    }
  };
  tick();
  setInterval(tick, 3000).unref();

  // Hand over quickly when this instance is stopped
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, async () => {
      try { if (leader) await pub.del(LOCK); } finally { process.exit(0); }
    });
  }
}