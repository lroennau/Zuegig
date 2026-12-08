#!/usr/bin/env python3
"""Routes the demo trains along real railway lines and writes src/sync/demoTracks.ts.

Source: Natural Earth 1:10m railroads (public domain), downloaded once:
  curl -L -o /tmp/ne_10m_railroads.geojson \
    https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_railroads.geojson
  python3 scripts/build-demo-tracks.py /tmp/ne_10m_railroads.geojson

For every demo line the stations are snapped to the nearest track vertex and joined by the
shortest path through the rail network; the result is simplified (Douglas-Peucker, 40 m)
and stored as encoded polylines together with the index of every stop in the path.
"""
import heapq
import json
import math
import sys

BBOX = (5.5, 47.0, 15.5, 55.2)  # lon/lat box around Germany
SNAP_M = 600  # join dangling line ends to the network within this distance
TOLERANCE_M = 40

# Stations (lat, lon) in travel order per demo train. Must match the stops in demoData.ts.
LINES = {
    'ICE1001': [
        ('Berlin Hbf', 52.5251, 13.3694),
        ('Signalhalt bei Treuenbrietzen', 52.0975, 12.8720),
        ('Leipzig Hbf', 51.3455, 12.3821),
        ('Erfurt Hbf', 50.9730, 11.0384),
        ('Nürnberg Hbf', 49.4458, 11.0825),
        ('München Hbf', 48.1402, 11.5586),
    ],
    'ICE578': [
        ('Hamburg Hbf', 53.5530, 10.0067),
        ('Bremen Hbf', 53.0835, 8.8136),
        ('Osnabrück Hbf', 52.2729, 8.0617),
        ('Dortmund Hbf', 51.5176, 7.4593),
        ('Düsseldorf Hbf', 51.2199, 6.7943),
        ('Köln Hbf', 50.9432, 6.9586),
    ],
    'IC2013': [
        ('Frankfurt Hbf', 50.1071, 8.6638),
        ('Mannheim Hbf', 49.4794, 8.4689),
        ('Heidelberg Hbf', 49.4035, 8.6758),
        ('Stuttgart Hbf', 48.7841, 9.1817),
    ],
    'RE1': [
        ('Potsdam Hbf', 52.3906, 13.0645),
        ('Berlin Hbf', 52.5251, 13.3694),
        ('Berlin Ostbahnhof', 52.5104, 13.4344),
        ('Fürstenwalde', 52.3580, 14.0610),
        ('Frankfurt (Oder)', 52.3366, 14.5462),
    ],
    'ICE73': [
        ('Berlin Hbf', 52.5251, 13.3694),
        ('Hamburg Hbf', 53.5530, 10.0067),
    ],
}


def hav(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def load(path):
    data = json.load(open(path, encoding='utf-8'))
    lines = []
    for f in data['features']:
        g = f['geometry']
        if not g:
            continue
        parts = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
        for part in parts:
            if any(BBOX[0] <= x <= BBOX[2] and BBOX[1] <= y <= BBOX[3] for x, y in part):
                lines.append([(round(y, 6), round(x, 6)) for x, y in part])
    return lines


def build_graph(lines):
    adj = {}

    def edge(a, b):
        if a == b:
            return
        d = hav(a, b)
        adj.setdefault(a, {})[b] = d
        adj.setdefault(b, {})[a] = d

    for line in lines:
        for a, b in zip(line, line[1:]):
            edge(a, b)
    # Join dangling ends (gaps in the source data) to the nearest other vertex.
    grid = {}
    for v in adj:
        grid.setdefault((int(v[0] * 50), int(v[1] * 30)), []).append(v)
    for v in [v for v, n in adj.items() if len(n) == 1]:
        best, bd = None, SNAP_M
        gx, gy = int(v[0] * 50), int(v[1] * 30)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for w in grid.get((gx + dx, gy + dy), []):
                    if w is v or w in adj[v]:
                        continue
                    d = hav(v, w)
                    if d < bd:
                        best, bd = w, d
        if best:
            edge(v, best)
    return adj


def nearest(adj, p):
    return min(adj, key=lambda v: hav(v, p))


def shortest(adj, s, t):
    dist = {s: 0.0}
    prev = {}
    pq = [(0.0, s)]
    while pq:
        d, v = heapq.heappop(pq)
        if v == t:
            break
        if d > dist[v]:
            continue
        for w, c in adj[v].items():
            nd = d + c
            if nd < dist.get(w, math.inf):
                dist[w] = nd
                prev[w] = v
                heapq.heappush(pq, (nd, w))
    if t not in dist:
        raise SystemExit(f'no rail path {s} -> {t}')
    path = [t]
    while path[-1] != s:
        path.append(prev[path[-1]])
    return path[::-1], dist[t]


def local(o, p):
    k = math.cos(math.radians(o[0]))
    return ((p[1] - o[1]) * 111320 * k, (p[0] - o[0]) * 110540)


def simplify(pts, tol):
    if len(pts) <= 2:
        return pts
    o = pts[0]
    xy = [local(o, p) for p in pts]
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = xy[a]
        bx, by = xy[b]
        dx, dy = bx - ax, by - ay
        l2 = dx * dx + dy * dy
        best, bi = -1, -1
        for i in range(a + 1, b):
            px, py = xy[i]
            t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) if l2 else 0
            d = math.hypot(px - ax - t * dx, py - ay - t * dy)
            if d > best:
                best, bi = d, i
        if bi > 0 and best > tol:
            keep[bi] = True
            stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


def encode(points):
    out, last = [], (0, 0)
    for lat, lon in points:
        cur = (round(lat * 1e5), round(lon * 1e5))
        for v in (cur[0] - last[0], cur[1] - last[1]):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 0x20:
                out.append(chr((0x20 | (v & 0x1F)) + 63))
                v >>= 5
            out.append(chr(v + 63))
        last = cur
    return ''.join(out)


def main():
    adj = build_graph(load(sys.argv[1]))
    out = {}
    for train, stations in LINES.items():
        nodes = []
        for name, lat, lon in stations:
            n = nearest(adj, (lat, lon))
            off = hav(n, (lat, lon))
            if off > 3000:
                print(f'warning: {train} {name} is {off:.0f} m from the rail network', file=sys.stderr)
            nodes.append(n)
        # Station coordinates are the exact stop points; the rail path runs in between.
        path, stops = [], []
        for i in range(len(nodes) - 1):
            seg, _ = shortest(adj, nodes[i], nodes[i + 1])
            seg = simplify(seg, TOLERANCE_M)
            if not path:
                path.append(seg[0])
            stops.append(len(path) - 1)
            path.extend(seg[1:])
        stops.append(len(path) - 1)
        length = sum(hav(a, b) for a, b in zip(path, path[1:]))
        print(f'{train}: {len(path)} points, {length / 1000:.0f} km, stops at {stops}', file=sys.stderr)
        out[train] = (encode(path), stops)

    with open('src/sync/demoTracks.ts', 'w', encoding='utf-8') as f:
        f.write('// Generated by scripts/build-demo-tracks.py – do not edit by hand.\n')
        f.write('// Railway geometry: Natural Earth 1:10m railroads (public domain).\n\n')
        f.write('/** Encoded polyline (precision 5) per demo train, plus the path index of every stop. */\n')
        f.write('export const DEMO_TRACKS: Record<string, { path: string; stops: number[] }> = {\n')
        for train, (enc, stops) in out.items():
            f.write(f'  {train}: {{\n    path: {json.dumps(enc)},\n    stops: {json.dumps(stops)},\n  }},\n')
        f.write('};\n')


main()
