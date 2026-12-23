import { signInAnonymously } from 'firebase/auth';
import {
  endAt,
  get,
  getDatabase,
  onDisconnect,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  remove,
  serverTimestamp,
  set,
  startAt,
  limitToFirst,
  type Database,
  type DatabaseReference,
  type Unsubscribe,
} from 'firebase/database';
import { TRIP } from '../config';
import { cleanReportInput, decodeReport } from '../lib/reports';
import { decodePositions } from '../lib/positions';
import { isValidTrainKey } from '../lib/trainNumber';
import type { Fix, ReportInput, StatusReport } from '../types';
import { getFirebaseApp } from './firebase';
import { getFirebaseAuth } from './firebaseAuth';
import type { SentReport, TrainTransport, TransportHandlers } from './types';

/**
 * Live sync via Firebase Realtime Database.
 *
 *   positions/{TRAIN}/{uid}     { lat, lon, v?, h?, acc?, ts }          every ~5 s, removed on disconnect
 *   reports/{TRAIN}/{pushId}    { cat, coach?, note?, ts, by }          status reports, deleted after 24 h or by their author
 *
 * A position only exists while the device is connected and riding: the server deletes it as
 * soon as the connection drops (onDisconnect), and ending the ride deletes it right away.
 * The travel diary is never sent. Access rules: firebase/database.rules.json.
 */
export class FirebaseTransport implements TrainTransport {
  readonly kind = 'firebase' as const;
  private readonly db: Database;
  private uid: string | null = null;
  private train: string | null = null;
  private mine: DatabaseReference | null = null;
  private unsubscribers: Unsubscribe[] = [];
  private serverOffset = 0;
  private lastFix: Fix | null = null;
  private closed = false;

  constructor() {
    this.db = getDatabase(getFirebaseApp());
  }

  async connect(handlers: TransportHandlers): Promise<string> {
    handlers.onStatus('connecting');
    const auth = getFirebaseAuth(getFirebaseApp());
    // Wait for a stored login – otherwise every start would create a new anonymous user.
    await auth.authStateReady();
    const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
    if (this.closed) throw new Error('closed');
    this.uid = user.uid;

    let wasConnected = false;
    this.unsubscribers.push(
      onValue(ref(this.db, '.info/serverTimeOffset'), (snap) => {
        this.serverOffset = Number(snap.val()) || 0;
      }),
      onValue(ref(this.db, '.info/connected'), (snap) => {
        if (snap.val() === true) {
          wasConnected = true;
          handlers.onStatus('online');
          void this.armPresence();
        } else if (wasConnected) {
          handlers.onStatus('offline', 'Verbindung unterbrochen – ich versuche es weiter.');
        }
      }),
      onValue(
        ref(this.db, 'positions'),
        (snap) => handlers.onPositions(decodePositions(snap.val())),
        (err) => handlers.onStatus('error', err.message),
      ),
    );
    return user.uid;
  }

  async setTrain(train: string | null): Promise<void> {
    if (!this.uid) throw new Error('Noch nicht verbunden.');
    if (train === this.train) return;
    const old = this.mine;
    this.mine = null;
    this.train = train;
    if (old) {
      await onDisconnect(old).cancel().catch(() => undefined);
      await remove(old).catch((e) => console.warn('[zuegig] remove position', e));
    }
    if (train) {
      if (!isValidTrainKey(train)) throw new Error('Ungültige Zugnummer.');
      this.mine = ref(this.db, `positions/${train}/${this.uid}`);
      await this.armPresence();
    }
  }

  /** (Re-)registers the server-side cleanup and re-publishes after every (re)connect. */
  private async armPresence(): Promise<void> {
    const mine = this.mine;
    if (!mine) return;
    try {
      await onDisconnect(mine).remove();
      if (this.lastFix) this.writeFix(this.lastFix);
    } catch (e) {
      console.warn('[zuegig] presence', e);
    }
  }

  publishFix(fix: Fix): void {
    this.lastFix = fix;
    this.writeFix(fix);
  }

  private writeFix(fix: Fix): void {
    if (!this.mine) return;
    const loc: Record<string, unknown> = { lat: round(fix.lat, 5), lon: round(fix.lon, 5), ts: serverTimestamp() };
    if (fix.speed !== null) loc.v = round(Math.min(fix.speed, 139), 1);
    if (fix.heading !== null) loc.h = Math.round(fix.heading) % 360;
    if (fix.accuracy !== null) loc.acc = Math.min(9999, Math.round(fix.accuracy));
    set(this.mine, loc).catch((e) => console.warn('[zuegig] publish', e));
  }

  watchReports(train: string, onReports: (reports: StatusReport[]) => void): () => void {
    if (!isValidTrainKey(train)) return () => undefined;
    const base = ref(this.db, `reports/${train}`);
    const recent = query(base, orderByChild('ts'), startAt(this.now() - TRIP.reportMaxAgeMs));
    const unsubscribe = onValue(
      recent,
      (snap) => {
        const list: StatusReport[] = [];
        snap.forEach((child) => {
          const r = child.key ? decodeReport(child.key, train, child.val()) : null;
          if (r) list.push(r);
        });
        onReports(list);
      },
      (err) => console.warn('[zuegig] reports', err),
    );
    void this.deleteOldReports(base);
    return unsubscribe;
  }

  /** Keeps the database small: any client may delete reports older than 24 h (see rules). */
  private async deleteOldReports(base: DatabaseReference): Promise<void> {
    try {
      const old = await get(query(base, orderByChild('ts'), endAt(this.now() - TRIP.reportDeleteAfterMs - 60_000), limitToFirst(50)));
      const removals: Promise<void>[] = [];
      old.forEach((child) => {
        removals.push(remove(child.ref));
      });
      await Promise.all(removals);
    } catch (e) {
      console.warn('[zuegig] cleanup', e);
    }
  }

  sendReport(train: string, input: ReportInput): SentReport {
    if (!this.uid) throw new Error('Noch nicht verbunden.');
    if (!isValidTrainKey(train)) throw new Error('Ungültige Zugnummer.');
    const r = cleanReportInput(input);
    const node: Record<string, unknown> = { cat: r.category, ts: serverTimestamp(), by: this.uid };
    if (r.coach) node.coach = r.coach;
    if (r.note) node.note = r.note;
    const target = push(ref(this.db, `reports/${train}`));
    return {
      report: { id: target.key!, train, ...r, t: this.now(), by: this.uid },
      done: set(target, node),
    };
  }

  async deleteReport({ id, train }: Pick<StatusReport, 'id' | 'train'>): Promise<void> {
    if (!isValidTrainKey(train)) throw new Error('Ungültige Zugnummer.');
    // The rules allow this only for the author.
    await remove(ref(this.db, `reports/${train}/${id}`));
  }

  now(): number {
    return Date.now() + this.serverOffset;
  }

  async disconnect(): Promise<void> {
    this.closed = true;
    this.unsubscribers.forEach((unsubscribe) => unsubscribe());
    this.unsubscribers = [];
    const mine = this.mine;
    this.mine = null;
    this.train = null;
    if (!mine) return;
    try {
      await onDisconnect(mine).cancel();
      await remove(mine);
    } catch (e) {
      console.warn('[zuegig] disconnect', e);
    }
  }
}

function round(v: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}
