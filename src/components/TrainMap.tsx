// Web version (Leaflet). iOS/Android use TrainMap.native.tsx.
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Circle, CircleMarker, MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { RAILWAY_ATTRIBUTION, RAILWAY_TILE_URL, TILE_ATTRIBUTION, TILE_URL } from '../config';
import { colors } from '../theme';
import type { LatLon } from '../types';
import { cameraTarget, FOLLOW_ZOOM } from './camera';
import { CachedTileLayer } from './CachedTileLayer';
import type { Bounds, CameraMode, MapTrain, TrainMapProps } from './TrainMap.types';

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
  return (
    <View style={[styles.container, { bottom: insets.bottom }]}>
      <MapContainer
        center={[initialCenter.lat, initialCenter.lon]}
        zoom={initialZoom}
        zoomControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        <CachedTileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} maxZoom={19} />
        {railways ? <TileLayer url={RAILWAY_TILE_URL} attribution={RAILWAY_ATTRIBUTION} maxZoom={19} opacity={0.85} /> : null}
        {tracks.map((track, i) =>
          track.length > 1 ? (
            <Polyline key={i} positions={track.map(toTuple)} pathOptions={{ color: colors.primary, opacity: 0.8, weight: 4 }} />
          ) : null,
        )}
        {stops.map((s, i) => (
          <CircleMarker key={`s${i}`} center={toTuple(s)} radius={6} pathOptions={{ color: '#FFFFFF', weight: 2, fillColor: colors.warn, fillOpacity: 1 }} />
        ))}
        {myTrack.length > 1 ? (
          <Polyline positions={myTrack.map(toTuple)} pathOptions={{ color: colors.self, opacity: 0.85, weight: 4 }} />
        ) : null}
        {destination ? (
          <>
            <Circle
              center={toTuple(destination.point)}
              radius={destination.radiusM}
              pathOptions={{ color: colors.danger, weight: 2, fillColor: colors.danger, fillOpacity: 0.08, dashArray: '6 6' }}
            />
            <Marker position={toTuple(destination.point)} icon={flagIcon()} keyboard={false} interactive={false} />
          </>
        ) : null}
        {trains.map((t) => (
          <TrainMarker key={t.key} train={t} onPress={onPressTrain} />
        ))}
        {me ? (
          <CircleMarker
            center={toTuple(me)}
            radius={8}
            pathOptions={{ color: '#FFFFFF', weight: 3, fillColor: colors.self, fillOpacity: 1 }}
            interactive={false}
          />
        ) : null}
        <MapEvents onUserPan={onUserPan} onPressMap={onPressMap} />
        <CameraController
          camera={camera}
          cameraNonce={cameraNonce}
          me={me}
          trains={trains}
          fitBounds={fitBounds}
          topInset={insets.top}
          bottomInset={insets.bottom}
        />
      </MapContainer>
    </View>
  );
}

function TrainMarker({ train, onPress }: { train: MapTrain; onPress?: (key: string) => void }) {
  const { label, riders, mine, watched, selected, stale } = train;
  const icon = useMemo(() => trainIcon({ label, riders, mine, watched, selected, stale }), [label, riders, mine, watched, selected, stale]);
  return (
    <Marker
      position={[train.lat, train.lon]}
      icon={icon}
      title={label}
      keyboard={false}
      zIndexOffset={mine ? 1000 : selected ? 800 : watched ? 700 : 500}
      eventHandlers={onPress ? { click: () => onPress(train.key) } : undefined}
    />
  );
}

/**
 * Marker HTML: a badge with a speech-bubble tail under its lower left corner. The tail's tip is
 * the icon anchor, so it points exactly at the train's position. The label comes from a
 * validated train key; it is escaped anyway.
 */
function trainIcon(t: Pick<MapTrain, 'label' | 'riders' | 'mine' | 'watched' | 'selected' | 'stale'>): L.DivIcon {
  const bg = t.mine ? colors.self : t.watched ? colors.watched : colors.primary;
  const ring = t.selected ? `box-shadow:0 0 0 3px ${colors.text},0 2px 6px rgba(0,0,0,.35);` : 'box-shadow:0 2px 6px rgba(0,0,0,.35);';
  const html =
    `<div style="position:relative;display:inline-block;transform:translateY(calc(-100% - ${TAIL_H - 2}px));opacity:${t.stale ? 0.5 : 1}">` +
    `<div style="display:inline-flex;align-items:center;gap:5px;white-space:nowrap;` +
    `background:${bg};color:#fff;border:2px solid #fff;border-radius:999px 999px 999px 4px;padding:3px 9px 3px 7px;${ring}` +
    `font:800 13px system-ui,-apple-system,sans-serif">` +
    `<span style="font-size:14px">${t.watched && !t.mine ? '★' : '🚆'}</span>${escapeHtml(t.label)}` +
    `<span style="font-weight:700;opacity:.85;font-size:11px">· ${t.riders}</span></div>` +
    `<div style="position:absolute;left:0;top:calc(100% - 2px);width:0;height:0;` +
    `border-top:${TAIL_H}px solid ${bg};border-right:${TAIL_W}px solid transparent;filter:drop-shadow(0 1px 1px rgba(0,0,0,.25))"></div>` +
    `</div>`;
  return L.divIcon({ html, className: 'zg-train', iconSize: [0, 0], iconAnchor: [0, 0] });
}

/** Size of the marker tail in px (same as the apps). */
const TAIL_W = 10;
const TAIL_H = 12;

function flagIcon(): L.DivIcon {
  return L.divIcon({
    html: '<div style="transform:translate(-50%,-100%);font-size:26px;line-height:26px">🚩</div>',
    className: 'zg-flag',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function MapEvents({ onUserPan, onPressMap }: { onUserPan?: () => void; onPressMap?: (p: LatLon) => void }) {
  useMapEvents({
    dragstart: () => onUserPan?.(),
    click: (e) => onPressMap?.({ lat: e.latlng.lat, lon: e.latlng.lng }),
  });
  return null;
}

function CameraController({
  camera,
  cameraNonce,
  me,
  trains,
  fitBounds,
  topInset,
  bottomInset,
}: {
  camera: CameraMode;
  cameraNonce: number;
  me: LatLon | null;
  trains: MapTrain[];
  fitBounds: Bounds | null;
  topInset: number;
  bottomInset: number;
}) {
  const map = useMap();
  const lastFit = useRef({ at: 0, nonce: -1 });

  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 50);
    return () => clearTimeout(timer);
  }, [map, bottomInset]);

  useEffect(() => {
    const target = cameraTarget(camera, me, trains, fitBounds);
    if (!target) return;
    const now = Date.now();
    const forced = lastFit.current.nonce !== cameraNonce;
    if (camera === 'fit' && !forced) return;
    if (camera === 'overview' && !forced && now - lastFit.current.at < 10_000) return;
    lastFit.current = { at: now, nonce: cameraNonce };
    if (target.kind === 'bounds') {
      map.fitBounds(
        [
          [target.sw.lat, target.sw.lon],
          [target.ne.lat, target.ne.lon],
        ],
        { paddingTopLeft: [30, topInset + 30], paddingBottomRight: [30, 30], maxZoom: 14, animate: true },
      );
    } else {
      map.setView([target.center.lat, target.center.lon], forced ? FOLLOW_ZOOM : map.getZoom(), { animate: true });
    }
  }, [map, camera, cameraNonce, me, trains, fitBounds, topInset]);

  return null;
}

function toTuple(p: LatLon): [number, number] {
  return [p.lat, p.lon];
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const styles = StyleSheet.create({
  container: { position: 'absolute', top: 0, left: 0, right: 0 },
});
