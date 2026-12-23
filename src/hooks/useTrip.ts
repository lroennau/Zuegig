import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { prepareAlarmNotifications, ringAlarm } from '../alarm/notify';
import { prepareAlarmSound, previewAlarmSound, ringAlarmSound, stopAlarmSound } from '../alarm/sound';
import { TRIP, isFirebaseConfigured } from '../config';
import { checkAlarm, type AlarmCheck, type DestinationAlarm } from '../lib/destinationAlarm';
import { describeError } from '../lib/errors';
import { formatDistance } from '../lib/format';
import { cleanReportInput, groupReports, type ReportGroup } from '../lib/reports';
import { StandstillDetector, type Standstill } from '../lib/standstill';
import { fellowRiders, locateTrains, type TrainSummary } from '../lib/trains';
import { TripRecorder, type Trip } from '../lib/trip';
import { clearActiveSnapshot, saveActiveSnapshot } from '../state/diary';
import { DemoTransport } from '../sync/demoTransport';
import { FirebaseTransport } from '../sync/firebaseTransport';
import type { TrainTransport, TransportStatus } from '../sync/types';
import type { Fix, LatLon, ReportInput, RiderPosition, StatusReport } from '../types';
import { useOwnLocation, type OwnLocation } from './useOwnLocation';

export type TripOptions = {
  /** Train key I ride on, or null to only watch the map. */
  train: string | null;
  demo: boolean;
  /** Setting "Mindestens … Mitreisende": trains with fewer riders stay off the map (mine never). */
  minRiders: number;
};

export type TripState = {
  status: TransportStatus;
  statusMessage?: string;
  /** Location state (in the demo always active). */
  location: OwnLocation;
  me: Fix | null;
  myTrack: LatLon[];
  distanceM: number;
  startedAt: number;
  /** Trains for the map: at least `minRiders` riders, or my own. */
  trains: TrainSummary[];
  /** Every train number with fresh positions, located but not filtered (for followed trains). */
  located: TrainSummary[];
  /** Other devices on my train. */
  fellows: number;
  /** Reports on my train, grouped. */
  myReports: ReportGroup[];
  /** Ids of my reports that go into the diary with this ride. */
  diaryReportIds: string[];
  standstill: Standstill | null;
  alarm: DestinationAlarm | null;
  alarmCheck: AlarmCheck | null;
  now: number;
  myId: string | null;
};

export type TripActions = {
  sendReport: (train: string, input: ReportInput) => Promise<void>;
  /** Deletes one of my own reports for everyone, also from this ride's diary entry. */
  deleteReport: (report: StatusReport) => Promise<void>;
  /** Keeps one of my own reports for the diary, or leaves it out. */
  setReportInDiary: (report: StatusReport, keep: boolean) => void;
  /** Follows the reports of another train (e.g. one tapped on the map). */
  watchReports: (train: string, onReports: (groups: ReportGroup[]) => void) => () => void;
  setAlarm: (destination: LatLon | null, radiusM?: number) => void;
  setAlarmRadius: (radiusM: number) => void;
  /** Stops the ringing alarm ("Wecker aus"); it stays quiet for this destination and radius. */
  silenceAlarm: () => void;
  /** Plays the alarm chime once, to check the phone's volume. */
  testAlarmSound: () => void;
  /** Ends the ride. Returns the trip for the diary (null when only watching). */
  finish: () => Trip | null;
};

/**
 * Everything a ride needs: connection, my position (GPS or demo), the trains on the map,
 * reports, the diary recording, the standstill detector and the destination alarm.
 */
export function useTrip({ train, demo, minRiders }: TripOptions): TripState & TripActions {
  const transport = useMemo<TrainTransport>(
    () => (demo || !isFirebaseConfigured ? new DemoTransport() : new FirebaseTransport()),
    [demo],
  );
  const [status, setStatus] = useState<{ status: TransportStatus; message?: string }>({ status: 'connecting' });
  const [myId, setMyId] = useState<string | null>(null);
  const [positions, setPositions] = useState<RiderPosition[]>([]);
  const [me, setMe] = useState<Fix | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [myReportsRaw, setMyReportsRaw] = useState<StatusReport[]>([]);
  const [diaryReportIds, setDiaryReportIds] = useState<string[]>([]);
  const [standstill, setStandstill] = useState<Standstill | null>(null);
  const [alarm, setAlarmState] = useState<DestinationAlarm | null>(null);
  const [alarmCheck, setAlarmCheck] = useState<AlarmCheck | null>(null);
  const [progress, setProgress] = useState<{ track: LatLon[]; distanceM: number }>({ track: [], distanceM: 0 });

  // Mutable helpers that live as long as the ride (created once, never replaced).
  const [startedAt] = useState(() => Date.now());
  const [recorder] = useState(() =>
    train ? new TripRecorder({ id: `trip-${Date.now().toString(36)}`, train, startedAt: Date.now(), demo }) : null,
  );
  const [detector] = useState(() => new StandstillDetector(TRIP.standstill));
  const alarmRef = useRef<DestinationAlarm | null>(null);
  /** Loudest volume reached for the current alarm – the sound never gets quieter again (GPS jitter, passing the destination). */
  const alarmPeak = useRef(0);
  const lastSent = useRef({ at: 0 });
  const finished = useRef(false);
  const sentReports = useRef(new Map<string, number>());

  // Connect, choose the train, leave on unmount.
  useEffect(() => {
    let cancelled = false;
    transport
      .connect({
        onPositions: (list) => !cancelled && setPositions(list),
        onStatus: (s, message) => !cancelled && setStatus({ status: s, message }),
      })
      .then(async (id) => {
        if (cancelled) return;
        setMyId(id);
        await transport.setTrain(train);
      })
      .catch((e: unknown) => {
        if (!cancelled && !(e instanceof Error && e.message === 'closed')) {
          setStatus({ status: 'error', message: describeError(e) });
        }
      });
    return () => {
      cancelled = true;
      void transport.disconnect();
    };
  }, [transport, train]);

  // Reports on my train.
  useEffect(() => {
    if (!train || !myId) return;
    return transport.watchReports(train, setMyReportsRaw);
  }, [transport, train, myId]);

  // One clock for ages, freshness and aggregation.
  useEffect(() => {
    const timer = setInterval(() => setNow(transport.now()), 1000);
    return () => clearInterval(timer);
  }, [transport]);

  const onFix = useCallback(
    (fix: Fix) => {
      if (finished.current) return;
      setMe(fix);
      if (train) {
        const t = Date.now();
        if (t - lastSent.current.at >= TRIP.publishIntervalMs) {
          lastSent.current.at = t;
          transport.publishFix(fix);
        }
        if (recorder) {
          recorder.push(fix);
          setProgress({ track: recorder.track, distanceM: recorder.distanceM });
        }
        const ended = detector.push(fix);
        if (ended) recorder?.addStandstill(ended);
        setStandstill(detector.current());
      }
      const a = alarmRef.current;
      if (a) {
        const check = checkAlarm(a, fix, fix.speed);
        setAlarmCheck(check);
        if (check.ring) {
          alarmRef.current = { ...a, triggered: true };
          setAlarmState(alarmRef.current);
          void ringAlarm('Bald da!', `Noch ${formatDistance(check.distanceM)} bis zu deinem Ziel.`);
        }
        // Once triggered it keeps ringing (also if the train passes the destination) until switched off.
        if (alarmRef.current?.triggered && !alarmRef.current.silenced) {
          alarmPeak.current = Math.max(alarmPeak.current, check.volume);
          ringAlarmSound(alarmPeak.current);
        }
      }
    },
    [train, transport, recorder, detector],
  );

  // Heartbeat: re-send the last position while standing (the train may wait for a while).
  useEffect(() => {
    if (!train) return;
    const timer = setInterval(() => {
      const t = Date.now();
      if (me && t - lastSent.current.at >= TRIP.heartbeatMs) {
        lastSent.current.at = t;
        transport.publishFix({ ...me, t });
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [train, transport, me]);

  // My position: GPS – or, in the demo, the simulated seat on ICE 1001.
  const gps = useOwnLocation(!(transport instanceof DemoTransport), onFix);
  useEffect(() => {
    if (!(transport instanceof DemoTransport)) return;
    return transport.subscribeOwnFixes(onFix);
  }, [transport, onFix]);
  const location: OwnLocation =
    transport instanceof DemoTransport ? { status: 'active', background: 'active', retry: () => undefined } : gps;

  // Snapshot of the ride, so a crash or a killed app keeps the diary entry.
  useEffect(() => {
    if (!train) return;
    const timer = setInterval(() => {
      if (recorder && !finished.current && recorder.track.length > 1) {
        void saveActiveSnapshot(recorder.finish(Date.now(), detector.current()));
      }
    }, TRIP.snapshotIntervalMs);
    return () => clearInterval(timer);
  }, [train, recorder, detector]);

  const located = useMemo(
    () => locateTrains(positions, { now, maxAgeMs: TRIP.positionMaxAgeMs, ...TRIP.locate, myId }),
    [positions, now, myId],
  );
  const trains = useMemo(() => located.filter((t) => t.mine || t.riders >= minRiders), [located, minRiders]);
  const fellows = train ? fellowRiders(positions, train, myId, { now, maxAgeMs: TRIP.positionMaxAgeMs }) : 0;
  const myReports = useMemo(
    () => groupReports(myReportsRaw, { now, maxAgeMs: TRIP.reportMaxAgeMs, myId }),
    [myReportsRaw, now, myId],
  );

  const setReportInDiary = useCallback(
    (report: StatusReport, keep: boolean) => {
      if (!recorder) return;
      if (keep) recorder.addReport(report);
      else recorder.removeReport(report.id);
      setDiaryReportIds(recorder.reportIds);
    },
    [recorder],
  );

  const sendReport = useCallback(
    async (target: string, input: ReportInput) => {
      const key = cooldownKey(target, cleanReportInput(input));
      const last = sentReports.current.get(key);
      if (last && Date.now() - last < TRIP.reportCooldownMs) {
        throw new Error('Das hast du gerade schon gemeldet. Danke!');
      }
      const { report, done } = transport.sendReport(target, input);
      // Into the diary right away: without a signal, `done` may not settle before the ride ends.
      setReportInDiary(report, true);
      try {
        await done;
      } catch (e) {
        setReportInDiary(report, false);
        throw e;
      }
      sentReports.current.set(key, Date.now());
    },
    [transport, setReportInDiary],
  );

  const deleteReport = useCallback(
    async (report: StatusReport) => {
      const kept = recorder?.reportIds.includes(report.id) ?? false;
      // First the diary: without a signal, the deletion may not be confirmed before the ride ends.
      setReportInDiary(report, false);
      try {
        await transport.deleteReport(report);
      } catch (e) {
        setReportInDiary(report, kept);
        throw e;
      }
      // A corrected report may follow at once.
      sentReports.current.delete(cooldownKey(report.train, report));
    },
    [transport, recorder, setReportInDiary],
  );

  const watchReports = useCallback(
    (target: string, onReports: (groups: ReportGroup[]) => void) =>
      transport.watchReports(target, (list) =>
        onReports(groupReports(list, { now: transport.now(), maxAgeMs: TRIP.reportMaxAgeMs, myId })),
      ),
    [transport, myId],
  );

  const setAlarm = useCallback(
    (destination: LatLon | null, radiusM?: number) => {
      stopAlarmSound();
      alarmPeak.current = 0;
      if (!destination) {
        alarmRef.current = null;
        setAlarmState(null);
        setAlarmCheck(null);
        return;
      }
      void prepareAlarmNotifications();
      prepareAlarmSound();
      const next: DestinationAlarm = {
        destination,
        radiusM: radiusM ?? alarmRef.current?.radiusM ?? 2000,
        triggered: false,
        silenced: false,
      };
      alarmRef.current = next;
      setAlarmState(next);
      setAlarmCheck(me ? checkAlarm(next, me, me.speed) : null);
    },
    [me],
  );

  const setAlarmRadius = useCallback(
    (radiusM: number) => {
      const a = alarmRef.current;
      if (!a) return;
      stopAlarmSound();
      alarmPeak.current = 0;
      const next = { ...a, radiusM, triggered: false, silenced: false };
      alarmRef.current = next;
      setAlarmState(next);
      setAlarmCheck(me ? checkAlarm(next, me, me.speed) : null);
    },
    [me],
  );

  const silenceAlarm = useCallback(() => {
    stopAlarmSound();
    const a = alarmRef.current;
    if (!a) return;
    alarmRef.current = { ...a, silenced: true };
    setAlarmState(alarmRef.current);
  }, []);

  const testAlarmSound = useCallback(() => previewAlarmSound(), []);

  // Never keep ringing after leaving the ride screen.
  useEffect(() => () => stopAlarmSound(), []);

  const finish = useCallback((): Trip | null => {
    finished.current = true;
    stopAlarmSound();
    if (!recorder) return null;
    void clearActiveSnapshot();
    return recorder.finish(Date.now(), detector.current());
  }, [recorder, detector]);

  return {
    status: status.status,
    statusMessage: status.message,
    location,
    me,
    myTrack: progress.track,
    distanceM: progress.distanceM,
    startedAt,
    trains,
    located,
    fellows,
    myReports,
    diaryReportIds,
    standstill,
    alarm,
    alarmCheck,
    now,
    myId,
    sendReport,
    deleteReport,
    setReportInDiary,
    watchReports,
    setAlarm,
    setAlarmRadius,
    silenceAlarm,
    testAlarmSound,
    finish,
  };
}

function cooldownKey(train: string, { category, coach }: Pick<ReportInput, 'category' | 'coach'>): string {
  return `${train}:${category}:${coach ?? ''}`;
}
