import { app } from './app.js';
import { initDb } from './db.js';
import { startHub } from './ws.js';
import { startBus } from './bus.js';
import { startSimulator } from './simulator.js';
import { startCommentary } from './commentary.js';
import { startSummaries } from './summary.js';
import { startPush } from './push.js';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing');
await initDb();
const port = process.env.PORT || 4000;
const server = app.listen(port, () => console.log(`API running on http://localhost:${port}`));
startHub(server);
startBus();
startCommentary();
startSummaries();
startPush();
startSimulator();