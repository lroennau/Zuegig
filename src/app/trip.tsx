import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { LocationHelp } from '../components/LocationHelp';
import { REPORT_MINUTES, ReportForm, ReportList } from '../components/Reports';
import { Tacho } from '../components/Tacho';
import { WatchPanel } from '../components/WatchPanel';
import TrainMap from '../components/TrainMap';
import type { Bounds, CameraMode, MapTrain } from '../components/TrainMap.types';
import { DEFAULT_CENTER, TRIP, isFirebaseConfigured } from '../config';
import { useKeepOpenHint } from '../hooks/useKeepOpenHint';
import { useKeyboardTop } from '../hooks/useKeyboardTop';
import { useKeepScreenOn } from '../hooks/useKeepScreenOn';
import { useRailwayLayer } from '../hooks/useRailwayLayer';
import type { BackgroundMode } from '../hooks/useOwnLocation';
import { useTrip } from '../hooks/useTrip';
import { ALARM_RADII_M } from '../lib/destinationAlarm';
import { formatAge, formatClock, formatDistance, formatDuration, formatKmh } from '../lib/format';
import type { ReportGroup } from '../lib/reports';
import { isValidTrainKey, normalizeTrainNumber, trainLabel } from '../lib/trainNumber';
import { openLocationSettings } from '../location/background';
import { useDiary } from '../state/diary';
import { useWatch } from '../state/watch';
import { DEMO_TRAIN } from '../sync/demoData';
import { colors, radius, shadow, tabular } from '../theme';
import type { LatLon, ReportCategory } from '../types';

export default function TripRoute() {
  const params = useLocalSearchParams<{ zug?: string; demo?: string; watch?: string }>();
  const demo = params.demo === '1';
  const watch = params.watch === '1';
  const zug = typeof params.zug === 'string' ? normalizeTrainNumber(params.zug) : '';
  if (demo) return <TripScreen train={watch ? null : DEMO_TRAIN} demo />;
  if (!isFirebaseConfigured) return <Redirect href="/" />;
  if (watch) return <TripScreen train={null} demo={false} />;
  if (!isValidTrainKey(zug)) return <Redirect href="/" />;
  return <TripScreen train={zug} demo={false} />;
}

type Panel = { kind: 'main' } | { kind: 'watch' } | { kind: 'report'; category?: ReportCategory } | { kind: 'train'; key: string } | { kind: 'end' };

function TripScreen({ train, demo }: { train: string | null; demo: boolean }) {
  useKeepScreenOn();
  const [railways, toggleRailways] = useRailwayLayer();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const watch = useWatch();
  const trip = useTrip({ train, demo, minRiders: watch.minRiders });
  const { addTrip } = useDiary();

  const [camera, setCamera] = useState<CameraMode>(train ? 'follow' : 'overview');
  const [cameraNonce, setCameraNonce] = useState(0);
  const [fitBounds, setFitBounds] = useState<Bounds | null>(null);
  const [panel, setPanel] = useState<Panel>({ kind: 'main' });
  const [screenHeight, setScreenHeight] = useState(height);
  const keyboardTop = useKeyboardTop();
  const keyboardHeight = keyboardTop === null ? 0 : Math.max(0, screenHeight - keyboardTop);
  const typing = keyboardTop !== null;
  const panelScroll = useRef<ScrollViewInstance>(null);
  const [panelHeight, setPanelHeight] = useState(0);
  const [topHeight, setTopHeight] = useState(0);
  const [picking, setPicking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [locationHelpOpen, setLocationHelpOpen] = useState(false);
  const [otherReportsState, setOtherReports] = useState<{ key: string; groups: ReportGroup[] } | null>(null);

  const selectedKey = panel.kind === 'train' ? panel.key : null;
  // With followed trains, the map shows only those (and my own); otherwise every train.
  const watched = watch.watched;
  const mapTrains = useMemo<MapTrain[]>(
    () =>
      trip.trains
        .filter((t) => watched.length === 0 || t.key === train || watched.includes(t.key))
        .map((t) => ({
        key: t.key,
        lat: t.lat,
        lon: t.lon,
        label: trainLabel(t.key),
        riders: t.riders,
        mine: t.key === train,
        watched: watched.includes(t.key),
        selected: t.key === selectedKey,
        stale: trip.now - t.t > 90_000,
      })),
    [trip.trains, trip.now, train, selectedKey, watched],
  );

  // Reports of a train tapped on the map.
  const { watchReports, myId } = trip;
  useEffect(() => {
    if (!selectedKey || !myId) return;
    return watchReports(selectedKey, (groups) => setOtherReports({ key: selectedKey, groups }));
  }, [selectedKey, myId, watchReports]);
  const otherReports = otherReportsState && otherReportsState.key === selectedKey ? otherReportsState.groups : [];

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  // Each panel starts at its top, not where the previous one was scrolled to.
  useEffect(() => panelScroll.current?.scrollTo({ y: 0, animated: false }), [panel.kind]);

  const selectCamera = (mode: CameraMode) => {
    setCamera(mode);
    setCameraNonce((n) => n + 1);
  };

  /** Opens a train's panel and moves the map to it (if it has a position). */
  const showTrain = (key: string) => {
    setPicking(false);
    if (key === train) {
      setPanel({ kind: 'main' });
      selectCamera('follow');
      return;
    }
    setPanel({ kind: 'train', key });
    const t = trip.located.find((l) => l.key === key);
    if (t) {
      const d = 0.04;
      setFitBounds({ sw: { lat: t.lat - d, lon: t.lon - d }, ne: { lat: t.lat + d, lon: t.lon + d } });
      selectCamera('fit');
    }
  };

  const onPressMap = (point: LatLon) => {
    if (!picking) {
      if (panel.kind === 'train' || panel.kind === 'watch') setPanel({ kind: 'main' });
      return;
    }
    trip.setAlarm(point);
    setPicking(false);
    setToast('Zielwecker gestellt');
  };

  const leave = () => router.replace('/');
  const endRide = async (save: boolean) => {
    const result = trip.finish();
    if (save && result) {
      await addTrip(result);
      router.replace({ pathname: '/diary/[id]', params: { id: result.id } });
      return;
    }
    leave();
  };

  const keepOpen = useKeepOpenHint(!demo && train !== null && trip.me !== null);
  const status = statusBadge(trip.status, trip.statusMessage, trip.location.status, demo);
  const locationDenied = !demo && trip.location.status === 'denied';
  const backgroundHint = Platform.OS !== 'web' && trip.location.status === 'active' ? backgroundHintFor(trip.location.background) : null;
  const fellowsText =
    trip.fellows === 0 ? 'Noch keine Mitreisenden mit Zügig' : trip.fellows === 1 ? '1 Mitreisende*r mit Zügig' : `${trip.fellows} Mitreisende mit Zügig`;
  const selectedTrain = selectedKey ? trip.located.find((t) => t.key === selectedKey) ?? null : null;
  const watchPanel = (onClose?: () => void) => (
    <WatchPanel
      watched={watched}
      located={trip.located}
      minRiders={watch.minRiders}
      now={trip.now}
      onAdd={watch.add}
      onRemove={watch.remove}
      onMinRiders={watch.setMinRiders}
      onSelect={showTrain}
      onClose={onClose}
    />
  );

  return (
    <View style={styles.screen} onLayout={(e) => setScreenHeight(e.nativeEvent.layout.height)}>
      <TrainMap
        trains={mapTrains}
        me={trip.me}
        myTrack={trip.myTrack}
        destination={trip.alarm ? { point: trip.alarm.destination, radiusM: trip.alarm.radiusM } : null}
        railways={railways}
        camera={camera}
        fitBounds={fitBounds}
        cameraNonce={cameraNonce}
        onUserPan={() => setCamera('free')}
        onPressMap={onPressMap}
        onPressTrain={(key) => {
          setPicking(false);
          setPanel(key === train ? { kind: 'main' } : { kind: 'train', key });
        }}
        insets={{ top: topHeight, bottom: panelHeight }}
        initialCenter={DEFAULT_CENTER}
        initialZoom={6}
      />

      <View style={[styles.top, { paddingTop: insets.top + 8 }]} onLayout={(e) => setTopHeight(e.nativeEvent.layout.height)} pointerEvents="box-none">
        {train ? (
          <Tacho speed={trip.me?.speed ?? null} distanceM={trip.distanceM} durationMs={trip.now - trip.startedAt} />
        ) : (
          <Pressable onPress={leave} style={[styles.backChip, shadow]} accessibilityRole="button" accessibilityLabel="Zurück">
            <Ionicons name="chevron-back" size={20} color={colors.text} />
            <Text style={styles.backText}>Zurück</Text>
          </Pressable>
        )}
        <View style={styles.topRight} pointerEvents="box-none">
          <View style={[styles.trainChip, shadow]}>
            <Text style={styles.trainChipLabel}>{demo ? 'Demo' : train ? 'Mein Zug' : 'Live-Karte'}</Text>
            <Text style={styles.trainChipTitle}>{train ? trainLabel(train) : `${mapTrains.length} ${mapTrains.length === 1 ? 'Zug' : 'Züge'}`}</Text>
            {train ? (
              <View style={styles.fellowRow} accessibilityLabel={fellowsText}>
                <Ionicons name="people" size={14} color={colors.primary} />
                <Text style={[styles.fellowText, tabular]}>{trip.fellows}</Text>
              </View>
            ) : null}
          </View>
          {status ? (
            <Pressable
              disabled={!locationDenied}
              onPress={() => (Platform.OS === 'web' ? setLocationHelpOpen(true) : void Linking.openSettings())}
              style={[styles.badge, shadow, { backgroundColor: status.bg }]}
            >
              <Text style={[styles.badgeText, { color: status.fg }]} numberOfLines={3}>
                {status.text}
                {locationDenied ? ' ›' : ''}
              </Text>
            </Pressable>
          ) : null}
          {backgroundHint && train ? (
            <Pressable onPress={backgroundHint} style={[styles.bgChip, shadow]} accessibilityRole="button">
              <Ionicons name="phone-portrait-outline" size={14} color={colors.warn} />
              <Text style={styles.bgChipText}>Nur bei offener App</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {picking ? (
        <View style={[styles.floatWrap, { top: topHeight + 4 }]} pointerEvents="box-none">
          <View style={[styles.floatCard, shadow]}>
            <Ionicons name="flag" size={18} color={colors.danger} />
            <Text style={styles.floatText}>Tippe auf der Karte auf dein Ziel, zum Beispiel deinen Ausstiegsbahnhof.</Text>
            <Pressable onPress={() => setPicking(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Abbrechen">
              <Ionicons name="close" size={18} color={colors.muted} />
            </Pressable>
          </View>
        </View>
      ) : locationHelpOpen && locationDenied ? (
        <View style={[styles.floatWrap, { top: topHeight + 4 }]} pointerEvents="box-none">
          <View style={[styles.helpCard, shadow]}>
            <Text style={styles.helpTitle}>Standort freigeben</Text>
            <LocationHelp />
            <View style={styles.helpActions}>
              <Button title="Schließen" variant="ghost" onPress={() => setLocationHelpOpen(false)} />
              <Button
                title="Erneut versuchen"
                onPress={() => {
                  setLocationHelpOpen(false);
                  trip.location.retry();
                }}
              />
            </View>
          </View>
        </View>
      ) : keepOpen.hint ? (
        <View style={[styles.floatWrap, { top: topHeight + 4 }]} pointerEvents="box-none">
          <View style={[styles.floatCard, shadow]} accessibilityRole="alert">
            <Ionicons name="phone-portrait-outline" size={18} color={colors.warn} />
            <Text style={styles.floatText}>
              {keepOpen.hint === 'start'
                ? 'Display anlassen: Im Browser zeichnet Zügig nur auf, solange diese Seite geöffnet ist.'
                : 'Während die Seite im Hintergrund war, wurde nichts aufgezeichnet. Lass das Display an.'}
            </Text>
            <Pressable onPress={keepOpen.dismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel="Hinweis schließen">
              <Ionicons name="close" size={18} color={colors.muted} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* While typing, the panel needs the space above the keyboard. */}
      {typing ? null : (
        <View style={[styles.mapButtons, { bottom: panelHeight + 14 }]}>
          {train ? (
            <MapButton icon="search" active={panel.kind === 'watch'} onPress={() => setPanel(panel.kind === 'watch' ? { kind: 'main' } : { kind: 'watch' })} label="Züge verfolgen" />
          ) : null}
          <MapButton icon="git-commit" active={railways} onPress={toggleRailways} label="Bahnstrecken einblenden" />
          <MapButton icon="map" active={camera === 'overview'} onPress={() => selectCamera('overview')} label="Alle Züge zeigen" />
          {trip.me ? <MapButton icon="navigate" active={camera === 'follow'} onPress={() => selectCamera('follow')} label="Mir folgen" /> : null}
        </View>
      )}

      <View
        style={[
          styles.panel,
          shadow,
          typing
            ? { bottom: keyboardHeight, maxHeight: screenHeight - keyboardHeight - insets.top - 8 }
            : { paddingBottom: insets.bottom + 12, maxHeight: height * 0.55 },
        ]}
        onLayout={(e) => setPanelHeight(e.nativeEvent.layout.height)}
      >
        <ScrollView
          ref={panelScroll}
          contentContainerStyle={styles.panelContent}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => {
            // Very small displays or large fonts: rather the text field than the headline.
            if (typing && panel.kind === 'report') panelScroll.current?.scrollToEnd({ animated: false });
          }}
        >
          {panel.kind === 'report' && train ? (
            <ReportForm
              trainLabel={trainLabel(train)}
              initialCategory={panel.category}
              compact={typing}
              onCancel={() => setPanel({ kind: 'main' })}
              onSend={async (input) => {
                await trip.sendReport(train, input);
                setPanel({ kind: 'main' });
                setToast('Danke für deine Meldung!');
              }}
            />
          ) : panel.kind === 'end' ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Fahrt beenden?</Text>
              <Text style={styles.muted}>
                {formatDistance(trip.distanceM)} in {formatDuration(trip.now - trip.startedAt)}. Das Reisetagebuch bleibt nur auf diesem
                Gerät.
              </Text>
              {trip.diaryReportIds.length > 0 ? (
                <Text style={styles.muted}>
                  {trip.diaryReportIds.length === 1
                    ? 'Deine Meldung kommt mit ins Tagebuch.'
                    : `Deine ${trip.diaryReportIds.length} Meldungen kommen mit ins Tagebuch.`}
                </Text>
              ) : null}
              <Button title="Im Tagebuch speichern" icon="book" onPress={() => void endRide(true)} />
              <Button title="Nicht speichern" variant="secondary" onPress={() => void endRide(false)} />
              <Button title="Weiterfahren" variant="ghost" onPress={() => setPanel({ kind: 'main' })} />
            </View>
          ) : panel.kind === 'watch' ? (
            watchPanel(() => setPanel({ kind: 'main' }))
          ) : panel.kind === 'train' ? (
            <View style={styles.section}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>{trainLabel(panel.key)}</Text>
                <Pressable onPress={() => setPanel({ kind: 'main' })} hitSlop={10} accessibilityRole="button" accessibilityLabel="Schließen">
                  <Ionicons name="close" size={24} color={colors.muted} />
                </Pressable>
              </View>
              {selectedTrain ? (
                <Text style={styles.muted}>
                  {selectedTrain.riders === 1 ? '1 Mitreisende*r' : `${selectedTrain.riders} Mitreisende`} ·{' '}
                  {formatKmh(selectedTrain.speed)} · {formatAge(trip.now - selectedTrain.t)}
                  {selectedTrain.riders < watch.minRiders ? ` · erst ab ${watch.minRiders} auf der Karte` : ''}
                </Text>
              ) : (
                <Text style={styles.muted}>Gerade teilt niemand diesen Zug.</Text>
              )}
              {watched.includes(panel.key) ? (
                <Button title="Nicht mehr verfolgen" icon="trash-outline" variant="secondary" onPress={() => watch.remove(panel.key)} />
              ) : (
                <Button
                  title={watched.length >= TRIP.maxWatched ? `Schon ${TRIP.maxWatched} Züge verfolgt` : 'Verfolgen'}
                  icon="star"
                  variant="secondary"
                  disabled={watched.length >= TRIP.maxWatched}
                  onPress={() => watch.add(panel.key)}
                />
              )}
              <ReportList
                groups={otherReports}
                now={trip.now}
                empty="Keine aktuellen Meldungen für diesen Zug."
                onDelete={trip.deleteReport}
              />
            </View>
          ) : train ? (
            <>
              {trip.standstill ? (
                <View style={[styles.banner, { backgroundColor: '#FFF4E5' }]}>
                  <Ionicons name="pause-circle" size={22} color={colors.warn} />
                  <View style={styles.flex}>
                    <Text style={styles.bannerTitle}>Zug steht seit {formatClock(trip.standstill.since)} Uhr</Text>
                    <Text style={styles.muted}>{formatDuration(trip.now - trip.standstill.since)} Stillstand</Text>
                  </View>
                  <Button title="Melden" variant="secondary" onPress={() => setPanel({ kind: 'report', category: 'verspaetung' })} style={styles.smallButton} />
                </View>
              ) : null}

              <AlarmSection
                alarm={trip.alarm}
                check={trip.alarmCheck}
                onPick={() => {
                  setPicking(true);
                  selectCamera(trip.me ? 'follow' : 'overview');
                }}
                onRadius={trip.setAlarmRadius}
                onRemove={() => trip.setAlarm(null)}
                onSilence={trip.silenceAlarm}
                onTest={trip.testAlarmSound}
              />

              <Pressable onPress={() => setPanel({ kind: 'watch' })} style={styles.alarmButton} accessibilityRole="button">
                <Ionicons name="star" size={20} color={colors.watched} />
                <View style={styles.flex}>
                  <Text style={styles.alarmTitle}>Züge verfolgen</Text>
                  <Text style={styles.muted}>
                    {watched.length === 0 ? `Bis zu ${TRIP.maxWatched} Züge suchen und auf der Karte zeigen` : `${watched.length} von ${TRIP.maxWatched} verfolgt`}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.faint} />
              </Pressable>

              <View style={styles.section}>
                <View style={styles.rowBetween}>
                  <View style={styles.flex}>
                    <Text style={styles.sectionTitle}>Meldungen</Text>
                    <Text style={styles.muted}>{fellowsText}</Text>
                  </View>
                  <Button title="Melden" icon="megaphone" onPress={() => setPanel({ kind: 'report' })} style={styles.smallButton} />
                </View>
                <ReportList
                  groups={trip.myReports}
                  now={trip.now}
                  empty={`Noch keine Meldungen in den letzten ${REPORT_MINUTES} Minuten. Ist etwas los im Zug? Melde es für alle.`}
                  onDelete={trip.deleteReport}
                  diary={{ ids: trip.diaryReportIds, onChange: trip.setReportInDiary }}
                />
              </View>
              <Button title="Fahrt beenden" icon="stop-circle" variant="ghost" onPress={() => setPanel({ kind: 'end' })} />
            </>
          ) : (
            <>
            {watchPanel()}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Alle Züge mit Zügig-Nutzern</Text>
              {trip.trains.length === 0 ? (
                <Text style={styles.muted}>
                  {trip.located.length === 0
                    ? 'Gerade ist kein Zug unterwegs, den jemand teilt.'
                    : `Gerade hat kein Zug mindestens ${watch.minRiders} Mitreisende.`}
                </Text>
              ) : (
                trip.trains.map((t) => (
                  <Pressable key={t.key} onPress={() => showTrain(t.key)} style={styles.trainRow} accessibilityRole="button">
                    <Ionicons name={watched.includes(t.key) ? 'star' : 'train'} size={20} color={watched.includes(t.key) ? colors.watched : colors.primary} />
                    <Text style={styles.trainRowTitle}>{trainLabel(t.key)}</Text>
                    <Text style={styles.muted}>
                      {t.riders} · {formatKmh(t.speed)}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.faint} />
                  </Pressable>
                ))
              )}
            </View>
            </>
          )}
        </ScrollView>
      </View>

      {toast ? (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}
    </View>
  );
}

function AlarmSection({
  alarm,
  check,
  onPick,
  onRadius,
  onRemove,
  onSilence,
  onTest,
}: {
  alarm: ReturnType<typeof useTrip>['alarm'];
  check: ReturnType<typeof useTrip>['alarmCheck'];
  onPick: () => void;
  onRadius: (m: number) => void;
  onRemove: () => void;
  onSilence: () => void;
  onTest: () => void;
}) {
  if (!alarm) {
    return (
      <Pressable onPress={onPick} style={styles.alarmButton} accessibilityRole="button">
        <Ionicons name="alarm" size={20} color={colors.primary} />
        <View style={styles.flex}>
          <Text style={styles.alarmTitle}>Zielwecker stellen</Text>
          <Text style={styles.muted}>Weckt dich vor deinem Ausstieg</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>
    );
  }
  const ringing = alarm.triggered && !alarm.silenced;
  return (
    <View style={[styles.banner, { backgroundColor: alarm.triggered ? '#FDECEC' : colors.primarySoft, flexDirection: 'column', alignItems: 'stretch' }]}>
      <View style={styles.rowBetween}>
        <View style={[styles.row, styles.flex]}>
          <Ionicons name={alarm.triggered ? 'alarm' : 'alarm-outline'} size={20} color={alarm.triggered ? colors.danger : colors.primary} />
          <Text style={styles.bannerTitle}>
            {alarm.triggered ? 'Bald da! ' : 'Zielwecker: '}
            {check ? `noch ${formatDistance(check.distanceM)}` : 'warte auf Standort'}
            {check?.etaMs ? (check.etaMs < 60_000 ? ' · gleich' : ` · ca. ${formatDuration(check.etaMs)}`) : ''}
          </Text>
        </View>
        <Pressable onPress={onRemove} hitSlop={10} accessibilityRole="button" accessibilityLabel="Zielwecker entfernen">
          <Ionicons name="trash-outline" size={20} color={colors.muted} />
        </Pressable>
      </View>
      <View style={styles.radiusRow}>
        <Text style={styles.muted}>Wecken ab</Text>
        {ALARM_RADII_M.map((r) => (
          <Pressable
            key={r}
            onPress={() => onRadius(r)}
            style={[styles.radiusChip, r === alarm.radiusM && styles.radiusChipActive]}
            accessibilityRole="radio"
            accessibilityState={{ selected: r === alarm.radiusM }}
          >
            <Text style={[styles.radiusText, r === alarm.radiusM && { color: '#FFFFFF' }]}>{formatDistance(r)}</Text>
          </Pressable>
        ))}
      </View>
      {ringing ? (
        <Pressable onPress={onSilence} style={styles.silenceButton} accessibilityRole="button">
          <Ionicons name="notifications-off" size={20} color="#FFFFFF" />
          <Text style={styles.silenceText}>Wecker aus</Text>
        </Pressable>
      ) : (
        <View style={styles.rowBetween}>
          <Text style={[styles.muted, styles.flex]}>
            {alarm.silenced ? 'Wecker ausgeschaltet.' : 'Klingelt leise ab dem Radius und wird zum Ziel hin lauter.'}
          </Text>
          <Pressable onPress={onTest} hitSlop={8} accessibilityRole="button" style={styles.testButton}>
            <Ionicons name="volume-medium-outline" size={16} color={colors.primary} />
            <Text style={styles.testText}>Ton testen</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function MapButton({ icon, active, onPress, label }: { icon: ComponentProps<typeof Ionicons>['name']; active: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[styles.mapButton, shadow, active && { backgroundColor: colors.primary }]}
    >
      <Ionicons name={icon} size={22} color={active ? '#FFFFFF' : colors.text} />
    </Pressable>
  );
}

/** Explanation for the "Nur bei offener App" chip – or `null` when recording keeps running in the background. */
function backgroundHintFor(mode: BackgroundMode): (() => void) | null {
  const title = 'Nur bei offener App';
  switch (mode) {
    case 'expo-go':
      return () =>
        Alert.alert(
          title,
          'In Expo Go zeichnet Zügig nur auf, solange die App im Vordergrund ist. Für den Hintergrund brauchst du den Entwicklungs-Build (Anleitung: docs/ENTWICKLUNGS-BUILD.md).',
        );
    case 'denied':
      return () =>
        Alert.alert(
          title,
          `Damit Tagebuch, Zielwecker und Mitreisende auch bei gesperrtem Display funktionieren, stelle den Standortzugriff für Zügig auf ${
            Platform.OS === 'ios' ? '„Immer“' : '„Immer zulassen“'
          }.`,
          [
            { text: 'Später', style: 'cancel' },
            { text: 'Einstellungen öffnen', onPress: () => void openLocationSettings() },
          ],
        );
    case 'unavailable':
    case 'error':
      return () => Alert.alert(title, 'Auf diesem Gerät kann Zügig nicht im Hintergrund aufzeichnen. Lass die App während der Fahrt geöffnet.');
    default:
      return null;
  }
}

function statusBadge(status: string, message: string | undefined, locationStatus: string, demo: boolean): { text: string; fg: string; bg: string } | null {
  const error = { fg: '#FFFFFF', bg: colors.danger };
  if (!demo && locationStatus === 'denied') return { text: 'Standort nicht freigegeben', ...error };
  if (!demo && locationStatus === 'error') return { text: 'GPS-Fehler', ...error };
  if (!demo && locationStatus === 'requesting') return { text: 'Suche GPS …', fg: colors.text, bg: colors.card };
  if (status === 'error') return { text: message ?? 'Verbindungsfehler', ...error };
  if (status === 'offline') return { text: 'Offline – verbinde neu …', fg: '#FFFFFF', bg: colors.warn };
  if (status === 'connecting') return { text: 'Verbinde …', fg: colors.text, bg: colors.card };
  if (demo) return { text: 'Simulierte Züge', fg: colors.primaryPressed, bg: colors.primarySoft };
  return null;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E5E7EB' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    paddingBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  topRight: { alignItems: 'flex-end', gap: 8, maxWidth: 220 },
  backChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 14,
  },
  backText: { fontSize: 15, fontWeight: '700', color: colors.text },
  trainChip: { backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'flex-end' },
  trainChipLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  trainChipTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  fellowRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  fellowText: { fontSize: 14, fontWeight: '800', color: colors.primary },
  badge: { borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6 },
  badgeText: { fontSize: 13, fontWeight: '700' },
  bgChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  bgChipText: { fontSize: 13, fontWeight: '700', color: colors.warn },
  floatWrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  floatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 560,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  floatText: { flexShrink: 1, fontSize: 14, color: colors.text, lineHeight: 19 },
  helpCard: { width: '100%', maxWidth: 560, backgroundColor: colors.card, borderRadius: radius.md, padding: 16, gap: 12 },
  helpTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  helpActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  mapButtons: { position: 'absolute', right: 12, gap: 10 },
  mapButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  panelContent: { padding: 16, gap: 14, maxWidth: 640, width: '100%', alignSelf: 'center' },
  section: { gap: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 19 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.md, padding: 12 },
  bannerTitle: { fontSize: 15, fontWeight: '700', color: colors.text, flexShrink: 1 },
  smallButton: { paddingVertical: 9, paddingHorizontal: 14 },
  alarmButton: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  alarmTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  radiusRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 8 },
  silenceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.md,
    paddingVertical: 12,
    backgroundColor: colors.danger,
  },
  silenceText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  testButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8 },
  testText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  radiusChip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: colors.card },
  radiusChipActive: { backgroundColor: colors.primary },
  radiusText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  trainRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  trainRowTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    top: '40%',
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  toastText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});
