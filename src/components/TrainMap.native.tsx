import { useEffect, useRef, useState } from 'react';
import { Directory, Paths } from 'expo-file-system';
import { Linking, Platform, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import MapView, { Circle, Marker, Polyline, UrlTile } from 'react-native-maps';
import { APP_TILE_URL, RAILWAY_ATTRIBUTION, RAILWAY_TILE_URL, TILE_ATTRIBUTION } from '../config';
import { parseAttribution } from '../lib/attribution';
import { TILE_MAX_AGE_MS } from '../lib/tileCache';
import { colors } from '../theme';
import type { LatLon } from '../types';
import { cameraTarget, spanForZoom, tipPlacement, toRegion } from './camera';
import type { MapTrain, TrainMapProps } from './TrainMap.types';

/** iOS: Apple Maps (no API key needed). Android: Google Maps. Web: TrainMap.tsx (Leaflet). */
export default function TrainMap({
  trains = [],
  me = null,
  myTrack = [],
  tracks = [],
  stops = [],
  destination = null,
  railways = false,
  camera,
  fitBounds = null,
  cameraNonce,
  onUserPan,
  onPressMap,
  onPressTrain,
  insets,
  initialCenter,
  initialZoom,
}: TrainMapProps) {
  const mapRef = useRef<MapView>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const lastFit = useRef({ at: 0, nonce: -1 });
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const target = cameraTarget(camera, me, trains, fitBounds);
    if (!target || !mapRef.current || size.height === 0) return;
    const now = Date.now();
    const forced = lastFit.current.nonce !== cameraNonce;
    if (camera === 'fit' && !forced) return;
    if (camera === 'overview' && !forced && now - lastFit.current.at < 10_000) return;
    lastFit.current = { at: now, nonce: cameraNonce };
    mapRef.current.animateToRegion(toRegion(target, { ...size, top: insets.top, bottom: insets.bottom }), forced ? 500 : 900);
  }, [camera, cameraNonce, me, trains, fitBounds, size, insets.top, insets.bottom]);

  // Apple Maps can't tell user gestures from animations, so we watch the finger instead.
  const onTouchStart = (e: GestureResponderEvent) => {
    touchStart.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
  };
  const onTouchMove = (e: GestureResponderEvent) => {
    const s = touchStart.current;
    if (!s) return;
    if (Math.hypot(e.nativeEvent.pageX - s.x, e.nativeEvent.pageY - s.y) > 12) {
      touchStart.current = null;
      onUserPan?.();
    }
  };

  const span = spanForZoom(initialZoom);
  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
    >
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{ latitude: initialCenter.lat, longitude: initialCenter.lon, latitudeDelta: span, longitudeDelta: span }}
        showsUserLocation={false}
        showsCompass
        showsPointsOfInterests={false}
        pitchEnabled={false}
        rotateEnabled={false}
        toolbarEnabled={false}
        userInterfaceStyle="light"
        mapType={APP_TILE_URL && Platform.OS === 'android' ? 'none' : 'standard'}
        onPress={
          onPressMap
            ? (e) => {
                if (e.nativeEvent.action === 'marker-press') return;
                onPressMap({ lat: e.nativeEvent.coordinate.latitude, lon: e.nativeEvent.coordinate.longitude });
              }
            : undefined
        }
      >
        {APP_TILE_URL ? (
          <UrlTile
            urlTemplate={APP_TILE_URL}
            maximumZ={19}
            shouldReplaceMapContent
            tileCachePath={tileCachePath('map-tiles')}
            tileCacheMaxAge={TILE_MAX_AGE_MS / 1000}
            zIndex={-1}
          />
        ) : null}
        {railways ? (
          <UrlTile
            urlTemplate={RAILWAY_TILE_URL}
            maximumZ={19}
            opacity={0.85}
            tileCachePath={tileCachePath('rail-tiles')}
            tileCacheMaxAge={TILE_MAX_AGE_MS / 1000}
            zIndex={0}
          />
        ) : null}
        {tracks.map((track, i) =>
          track.length > 1 ? (
            <Polyline key={i} coordinates={track.map(toLatLng)} strokeColor="rgba(15, 118, 110, 0.8)" strokeWidth={4} />
          ) : null,
        )}
        {stops.map((s, i) => (
          <Marker key={`s${i}`} coordinate={toLatLng(s)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View style={[styles.dot, { backgroundColor: colors.warn }]} />
          </Marker>
        ))}
        {myTrack.length > 1 ? <Polyline coordinates={myTrack.map(toLatLng)} strokeColor={colors.self} strokeWidth={4} /> : null}
        {destination ? (
          <>
            <Circle
              center={toLatLng(destination.point)}
              radius={destination.radiusM}
              strokeColor={colors.danger}
              strokeWidth={2}
              fillColor="rgba(220, 38, 38, 0.08)"
              lineDashPattern={[6, 6]}
            />
            <Marker coordinate={toLatLng(destination.point)} anchor={{ x: 0.2, y: 1 }} tracksViewChanges={false} title="Ziel">
              <Text style={styles.flag}>🚩</Text>
            </Marker>
          </>
        ) : null}
        {trains.map((t) => (
          <TrainMarker key={t.key} train={t} onPress={onPressTrain} />
        ))}
        {me ? (
          <Marker coordinate={toLatLng(me)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} zIndex={200}>
            <View style={[styles.dot, styles.me]} />
          </Marker>
        ) : null}
      </MapView>
      {APP_TILE_URL || railways ? <Attribution bottom={insets.bottom} railways={railways} /> : null}
    </View>
  );
}

/** Size of the speech-bubble tail under the badge's lower left corner; its tip is the train's position. */
const TAIL_W = 10;
const TAIL_H = 12;

function TrainMarker({ train, onPress }: { train: MapTrain; onPress?: (key: string) => void }) {
  // Custom marker views are rendered to a bitmap: re-render only for a moment after the look changed.
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const look = `${train.label}|${train.riders}|${train.mine}|${train.watched}|${train.selected}|${train.stale}|${size?.width}x${size?.height}`;
  const [settledLook, setSettledLook] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSettledLook(look), 1500);
    return () => clearTimeout(timer);
  }, [look]);

  const bg = train.mine ? colors.self : train.watched ? colors.watched : colors.primary;
  // The tip sits at the view's lower left corner. Apple Maps centres the view on the coordinate
  // (move it with centerOffset), Google Maps uses the anchor fraction.
  const { centerOffset, anchor } = tipPlacement(size);
  return (
    <Marker
      coordinate={toLatLng(train)}
      anchor={anchor}
      centerOffset={centerOffset}
      tracksViewChanges={settledLook !== look}
      zIndex={train.mine ? 100 : train.selected ? 80 : train.watched ? 60 : 10}
      onPress={onPress ? () => onPress(train.key) : undefined}
    >
      <View
        style={{ opacity: train.stale ? 0.5 : 1, alignItems: 'flex-start' }}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (!size || Math.abs(size.width - width) > 0.5 || Math.abs(size.height - height) > 0.5) setSize({ width, height });
        }}
      >
        <View style={[styles.badge, { backgroundColor: bg }, train.selected && styles.badgeSelected]}>
          <Text style={styles.badgeText}>
            {train.watched && !train.mine ? '★' : '🚆'} {train.label} <Text style={styles.badgeCount}>· {train.riders}</Text>
          </Text>
        </View>
        <View style={[styles.tail, { borderTopColor: bg }]} />
      </View>
    </Marker>
  );
}

const cachePaths = new Map<string, string>();

/** Tiles are kept on the device for 30 days (cache folder – the system may clear it when space runs low). */
function tileCachePath(folder: string): string | undefined {
  let path = cachePaths.get(folder);
  if (path === undefined) {
    try {
      const dir = new Directory(Paths.cache, folder);
      dir.create({ intermediates: true, idempotent: true });
      path = dir.uri;
    } catch {
      path = '';
    }
    cachePaths.set(folder, path);
  }
  return path || undefined;
}

const BASE_ATTRIBUTION = APP_TILE_URL ? parseAttribution(TILE_ATTRIBUTION) : [];
const RAIL_ATTRIBUTION = parseAttribution(RAILWAY_ATTRIBUTION);

/** Required credit for the tile providers and OpenStreetMap, with tappable links. */
function Attribution({ bottom, railways }: { bottom: number; railways: boolean }) {
  const parts = railways
    ? [...BASE_ATTRIBUTION, ...(BASE_ATTRIBUTION.length ? [{ text: ' · ' }] : []), ...RAIL_ATTRIBUTION]
    : BASE_ATTRIBUTION;
  return (
    <View style={[styles.attribution, { bottom: bottom + 4 }]}>
      <Text style={styles.attributionText}>
        {parts.map((part, index) =>
          part.href ? (
            <Text key={index} style={styles.attributionLink} onPress={() => void Linking.openURL(part.href!)}>
              {part.text}
            </Text>
          ) : (
            part.text
          ),
        )}
      </Text>
    </View>
  );
}

function toLatLng(p: LatLon) {
  return { latitude: p.lat, longitude: p.lon };
}

const styles = StyleSheet.create({
  attribution: {
    position: 'absolute',
    right: 6,
    maxWidth: '80%',
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  attributionText: { fontSize: 10, color: '#334155' },
  attributionLink: { color: '#1D4ED8' },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#FFFFFF' },
  me: { width: 18, height: 18, borderRadius: 9, borderWidth: 3, backgroundColor: colors.self },
  flag: { fontSize: 26 },
  badge: {
    borderRadius: 999,
    borderBottomLeftRadius: 4,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  badgeSelected: { borderColor: colors.text, borderWidth: 3 },
  // Right triangle with a vertical left edge: its lower left corner is the tip. It overlaps the badge's
  // bottom border by 2 px so badge and tail read as one shape.
  tail: {
    width: 0,
    height: 0,
    marginTop: -2,
    borderTopWidth: TAIL_H,
    borderRightWidth: TAIL_W,
    borderRightColor: 'transparent',
  },
  badgeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  badgeCount: { fontWeight: '700', fontSize: 11 },
});
