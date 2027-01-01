// Where bookings are kept. One Firestore document holds the whole portal, so every change is one all-or-nothing step
// and two companies can never both get a booth. With no Firebase key set, a local file is used (for testing only).
import { current, fresh } from '../public/rules.js';
let store;

async function firestore() {
  const { initializeApp, cert, getApps } = await import('firebase-admin/app'), { getFirestore } = await import('firebase-admin/firestore');
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT, emu = process.env.FIRESTORE_EMULATOR_HOST;
  if (!getApps().length) { if (emu) initializeApp({ projectId: 'demo-icf' }); else { const key = JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')); initializeApp({ credential: cert(key), projectId: key.project_id }); } }
  const db = getFirestore(), main = db.doc('portal/main'), codes = db.collection('codes'), opt = { maxAttempts: 25 };
  return {
    read: async () => current((await main.get()).data() || fresh()),
    update: fn => db.runTransaction(async t => { const s = current((await t.get(main)).data() || fresh()), out = fn(s); s.rev++; t.set(main, s); return out; }, opt),
    code: (key, fn) => db.runTransaction(async t => { const ref = codes.doc(key), c = (await t.get(ref)).data() || {}, out = fn(c); if (Object.keys(c).length) t.set(ref, c); else t.delete(ref); return out; }, opt),
  };
}
async function file() {
  const fs = await import('node:fs/promises'), path = process.env.PORTAL_FILE || '.data/portal.json'; let d; try { d = JSON.parse(await fs.readFile(path, 'utf8')); } catch { d = { main: fresh(), codes: {} }; }
  const save = async () => { await fs.mkdir(path.replace(/[^/\\]*$/, '') || '.', { recursive: true }); await fs.writeFile(path, JSON.stringify(d, null, 1)); }; let q = Promise.resolve(); const one = f => { const p = q.then(f); q = p.catch(() => { }); return p; };
  return {
    read: async () => current(structuredClone(d.main)),
    update: fn => one(async () => { const s = current(structuredClone(d.main)), out = fn(s); s.rev++; d.main = s; await save(); return out; }),
    code: (key, fn) => one(async () => { const c = d.codes[key] || {}, out = fn(c); if (Object.keys(c).length) d.codes[key] = c; else delete d.codes[key]; await save(); return out; }),
  };
}
export function getStore() {
  if (store) return store; const cloud = process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIRESTORE_EMULATOR_HOST;
  if (!cloud && process.env.VERCEL) throw Error('FIREBASE_SERVICE_ACCOUNT is not set');
  return store = (cloud ? firestore() : file()).catch(e => { store = null; throw e; });
}
