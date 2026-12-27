"""Pack a named, open Digiroad section and a strip of MML terrain. All distances in metres."""
import argparse
import contextlib
import gzip
import json
from pathlib import Path

import numpy as np
import rasterio
from rasterio.merge import merge
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.spatial import cKDTree
import shapefile
from shapely import LineString, MultiLineString, Point, get_parts, line_merge, distance
from shapely.ops import substring


def select(links, config):
    a, b = Point(config['from']), Point(config['to'])
    options = [road for road in get_parts(line_merge(linestrings_collection(links)))
               if max(road.distance(a), road.distance(b)) < 2]
    if len(options) != 1:
        raise ValueError('Endpoints must identify one connected road within 2 m')
    road = options[0]
    start, end = road.project(a), road.project(b)
    if start > end:
        road = road.reverse()
        start, end = road.length-start, road.length-end
    extra = config['runout']
    if start < extra or end+extra > road.length or not 2000 <= end-start <= 3000:
        raise ValueError('Require 2–3 km and real approach/runout at both ends')
    return substring(road, start-extra, end+extra)


def linestrings_collection(links):
    return MultiLineString([links[key] for key in sorted(links)])


def read_road(folder, cfg):
    path = folder / 'DR_LINKKI_K.shp'
    crs = rasterio.crs.CRS.from_wkt(path.with_suffix('.prj').read_text())
    if crs.to_epsg() != 3067:
        raise ValueError('Expected ETRS-TM35FIN')
    links = {}
    with shapefile.Reader(str(path)) as src:
        for record in src.iterRecords(fields=['LINK_ID', 'TIENIMI_SU', 'TIENUMERO']):
            if record.TIENIMI_SU == cfg['name'] and record.TIENUMERO == cfg['roadNumber']:
                geom = src.shape(record.oid)
                if len(geom.parts) != 1:
                    raise ValueError('Split multipart links before importing')
                links[record.LINK_ID] = LineString(geom.points)
    road = select(links, cfg)
    active = {k for k, line in links.items() if road.intersection(line).length > .01}
    for data, key in [('LEVEYS', 'widthCm'), ('PAALLYSTETTY_TIE', 'surfaceCode')]:
        found = set()
        with shapefile.Reader(dbf=str(folder / f'DR_{data}_K.dbf')) as source:
            for row in source.iterRecords(fields=['LINK_ID', 'ARVO']):
                if row.LINK_ID in active:
                    if row.ARVO != cfg[key]:
                        raise ValueError(f'Unexpected {data} on {row.LINK_ID}')
                    found.add(row.LINK_ID)
        if found != active:
            raise ValueError(f'Missing {data} on {active-found}')
    return road, sorted(active)


def elevation(folder, cfg, bounds):
    with contextlib.ExitStack() as stack:
        tiles = [stack.enter_context(rasterio.open(folder / f)) for f in cfg['dem']]
        if any(t.crs.to_epsg() != 3067 or t.res != (2, 2) for t in tiles):
            raise ValueError('Use 2 m EPSG:3067 tiles')
        mosaic, transform = merge(tiles, bounds=bounds, nodata=-9999, target_aligned_pixels=True)

    def sample(xy):
        col, row = (~transform) * (xy[:, 0], xy[:, 1])
        z = map_coordinates(mosaic[0], [row-.5, col-.5], order=1, cval=-9999)
        if not np.all(np.isfinite(z) & (z > -100) & (z < 1400)):
            raise ValueError('Missing elevation in the driving corridor')
        return z
    return sample


def pack(road, cfg, dem):
    extra, cell = cfg['runout'], cfg['cell']
    length = road.length-2*extra
    # Keep both timing gates at sample indices.
    count = round(length/2)
    s = np.linspace(-extra, length+extra, round(road.length)+1)
    raw = np.array([road.interpolate(d+extra).coords[0] for d in s])
    smooth = lambda values, sigma: gaussian_filter1d(values, sigma/(s[1]-s[0]), axis=0, mode='nearest')
    xy = smooth(raw, cfg['smoothXY'])
    heights = smooth(dem(raw).astype(float), cfg['smoothHeight'])
    pad = round(extra/2)
    stations = np.r_[np.linspace(-extra, 0, pad, endpoint=False),
                     np.linspace(0, length, count+1), np.linspace(length, length+extra, pad+1)[1:]]
    origin = np.rint(np.mean(raw, axis=0)).astype(int)
    # x=east, z=north. Road coordinates in cm. Terrain in dm, stored as sparse row runs.
    points = np.column_stack([np.interp(stations, s, v) for v in [*xy.T, heights]])
    points[:, :2] -= origin
    cm = np.rint(points*100).astype(int)
    decoded = cm/100
    decoded[:, :2] += origin
    center = decoded[pad:pad+count+1]
    ref = substring(road, extra, road.length-extra)
    grid = []
    tree = cKDTree(decoded[:, :2])
    radius = cfg['corridor']
    lo = np.floor((cm[:, :2].min(axis=0)/100-radius)/cell).astype(int)
    hi = np.ceil((cm[:, :2].max(axis=0)/100+radius)/cell).astype(int)
    for j in range(lo[1], hi[1]+1):
        ids = np.arange(lo[0], hi[0]+1)
        coords = np.column_stack((ids, np.full_like(ids, j)))*cell+origin
        keep = ids[tree.query(coords)[0] <= radius]
        for run in np.split(keep, np.where(np.diff(keep)>1)[0]+1):
            if run.size:
                dm = np.rint(dem(coords[run-lo[0]])*10).astype(int)
                grid.append([int(j), int(run[0]), *dm.tolist()])
    obj = dict(version=1, origin=origin.tolist(), name=cfg['name'], width=cfg['playWidth'],
               start=pad, finish=pad+count, cell=cell, road=cm.tolist(), rows=grid)
    return obj, ref, center


def compare(ref, center, dem, output):
    import matplotlib
    matplotlib.use('Agg')
    from matplotlib import pyplot as plt
    axis = np.linspace(0, ref.length, int(np.ceil(ref.length*4))+1)
    src = np.array([ref.interpolate(v).coords[0] for v in axis])
    knots = np.linspace(0, ref.length, len(center))
    path = np.column_stack([np.interp(axis, knots, v) for v in center.T])
    original_z = dem(src)
    # Both directions: nearest point on the other polyline, not a vertex-to-vertex distance.
    from shapely import points
    shift = max(distance(points(path[:, :2]), ref).max(),
                distance(points(src), LineString(center[:, :2])).max())
    delta = abs(path[:, 2]-original_z).max()
    track = np.hypot(*np.diff(center[:, :2], axis=0).T)
    print(f'Digiroad {ref.length:.2f} m, packed {track.sum():.2f} m, offsets {shift:.3f} m XY, {delta:.3f} m Z')
    print(f'Height {center[:,2].min():.2f}–{center[:,2].max():.2f} m, max grade {max(abs(np.diff(center[:,2])/track)):.1%}')
    fig, (upper, lower) = plt.subplots(2, 1, figsize=(12, 6), height_ratios=[2, 1], layout='constrained')
    upper.plot(*src.T, color='#153849', lw=5, label='Digiroad')
    upper.plot(*path[:, :2].T, color='#ffbf5b', lw=2, ls='--', label='Pelin keskilinja')
    for xy, label in [(src[0], 'A'), (src[-1], 'B')]:
        upper.scatter(*xy, color='#ad411d', zorder=4)
        upper.annotate(label, xy, xytext=(0, 9), textcoords='offset points', weight='bold')
    upper.set_aspect('equal')
    upper.ticklabel_format(style='plain', useOffset=False)
    upper.set_title(f'Ouninpohjantie  /  Jämsä      •      ETRS-TM35FIN      •      suurin mitattu sivuero {shift:.2f} m', pad=20)
    lower.plot(axis, original_z, color='#153849', lw=3, label='MML 2 m')
    lower.plot(axis, path[:, 2], color='#e17a31', lw=1.6, label='Pelin korkeus')
    lower.set(xlabel='Etäisyys A:sta (m)', ylabel='N2000 (m)', title=f'Suurin mitattu korkeusero {delta:.2f} m')
    for ax in (upper, lower):
        ax.grid(alpha=.22)
        ax.legend(ncol=2, frameon=False, loc='upper right')
    fig.supxlabel('Väylävirasto, Digiroad 2/2026  ·  Maanmittauslaitos, Korkeusmalli 2 m  ·  27.12.2026  ·  CC BY 4.0  ·  Muokattu', fontsize=9)
    fig.savefig(output, dpi=145)
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser()
    for arg in ('config','roads','tiles','output'):
        parser.add_argument(arg, type=Path)
    parser.add_argument('--plot', type=Path)
    args = parser.parse_args()
    cfg = json.loads(args.config.read_text(encoding='utf8'))
    road, ids = read_road(args.roads, cfg)
    print('Links:', len(ids))
    margin = cfg['corridor'] + 16
    dem = elevation(args.tiles, cfg, road.buffer(margin).bounds)
    obj, ref, center = pack(road, cfg, dem)
    data = json.dumps(obj, separators=(',', ':'), allow_nan=False).encode()
    packed = gzip.compress(data, compresslevel=9, mtime=0)
    args.output.write_bytes(packed)
    print('JSON bytes:',len(data),'gzip:',len(packed))
    if args.plot:
        compare(ref, center, dem, args.plot)


if __name__ == '__main__':
    main()
