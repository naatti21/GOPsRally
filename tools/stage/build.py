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
import shapefile
from shapely import LineString, MultiLineString, Point, box, contains_xy, distance, get_parts, line_merge, make_valid, points, prepare, union_all
from shapely.geometry import shape as shape_of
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


def read_geojson(path, cfg):
    """The same road from the open WFS service. Width and surface are checked from the regional package only."""
    links = {}
    for item in json.loads(path.read_text(encoding='utf8'))['features']:
        if item['properties']['tienimi_su'] == cfg['name'] and item['properties']['tienumero'] == cfg['roadNumber']:
            links[item['properties']['link_id']] = LineString([c[:2] for c in item['geometry']['coordinates']])
    road = select(links, cfg)
    return road, sorted(k for k, line in links.items() if road.intersection(line).length > .01)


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


def pack(road, cfg, dem, themes=None):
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
    # x=east, z=north. Road coordinates in cm, land heights in dm.
    points = np.column_stack([np.interp(stations, s, v) for v in [*xy.T, heights]])
    points[:, :2] -= origin
    cm = np.rint(points*100).astype(int)
    decoded = cm/100
    decoded[:, :2] += origin
    center = decoded[pad:pad+count+1]
    ref = substring(road, extra, road.length-extra)
    # The land is a full rectangle around the road, so nothing has to be made up at its edges.
    lo = np.floor((cm[:, :2].min(axis=0)/100-cfg['margin'])/cell).astype(int)
    hi = np.ceil((cm[:, :2].max(axis=0)/100+cfg['margin'])/cell).astype(int)
    xs, zs = np.meshgrid(np.arange(lo[0], hi[0]+1)*cell+origin[0], np.arange(lo[1], hi[1]+1)*cell+origin[1])
    coords = np.column_stack((xs.ravel(), zs.ravel()))
    shape = xs.shape
    obj = dict(version=2, name=cfg['name'], origin=origin.tolist(), width=cfg['playWidth'], start=pad, finish=pad+count,
               cell=cell, columns=shape[1], rows=shape[0], x=int(lo[0]*cell), z=int(lo[1]*cell),
               road=deltas(cm), heights=deltas(np.rint(dem(coords)*10).astype(int).reshape(shape).T))
    if themes:
        obj |= surroundings(themes, coords, shape, origin, cfg)
    return obj, ref, center


def deltas(table):
    """Differences down each column, first value absolute. Small numbers pack well."""
    table = np.asarray(table)
    return np.vstack([table[:1], np.diff(table, axis=0)]).T.ravel().tolist()


# Topographic database classes, in the order of the numbers in "cover". Later ones win.
COVER = [('field', 32611), ('meadow', 32800), ('bog', (35300, 35411, 35412, 35421, 35422)), ('rock', 34100)]
WATER = (36200, 36313)
HOUSES = {42211: 'house', 42231: 'cabin', 42261: 'shed'}
LANES = (12131, 12132, 12141, 12316)


def read_themes(folder, sheets, bounds):
    """Polygons and lines of the MML topographic database, by class."""
    found = {}
    for sheet in sheets:
        for part in ('m', 'r', 'l'):
            for path in sorted(folder.rglob(f'{part}_{sheet}_[pv].shp')):
                with shapefile.Reader(str(path)) as source:
                    for item in source.iterShapeRecords(fields=['LUOKKA'], bbox=bounds):
                        geom = make_valid(shape_of(item.shape.__geo_interface__))
                        found.setdefault(int(item.record.LUOKKA), []).append(geom)
    return found


def surroundings(themes, coords, shape, origin, cfg):
    area = box(*coords.min(axis=0), *coords.max(axis=0))
    def merged(classes):
        classes = classes if isinstance(classes, tuple) else (classes,)
        geom = union_all([g for c in classes for g in themes.get(c, [])]).intersection(area)
        prepare(geom)
        return geom
    cover = np.zeros(len(coords), int)
    for number, (_, classes) in enumerate(COVER, 1):
        cover[contains_xy(merged(classes), coords)] = number
    # Metres inside the shoreline in half metres, negative on land, up to 32 m either way.
    water = merged(WATER)
    inside = contains_xy(water, coords)
    shore = np.where(inside, 1, -1)*np.minimum(32, distance(points(coords), water.boundary))
    near = lambda geom: np.rint((np.array(geom.coords)[:, :2]-origin)).astype(int).ravel().tolist()
    houses = []
    for code, kind in HOUSES.items():
        for geom in themes.get(code, []):
            if geom.area < 12 or not area.contains(geom):
                continue
            ring = np.array(geom.minimum_rotated_rectangle.exterior.coords)[:3]
            sides = np.hypot(*np.diff(ring, axis=0).T)
            along = np.diff(ring, axis=0)[int(np.argmax(sides))]
            x, z = np.array(geom.centroid.coords[0])-origin
            # Angle of the long side from north towards east, in degrees.
            houses.append([kind, round(x), round(z), round(np.degrees(np.arctan2(along[0], along[1])) % 180),
                           round(max(sides)), round(min(sides))])
    lanes = [near(line.simplify(1)) for code in LANES for road in themes.get(code, [])
             for line in get_parts(road.intersection(area)) if line.geom_type == 'LineString' and line.length > 12]
    return dict(cover=deltas(cover.reshape(shape).T), shore=deltas(np.rint(shore*2).astype(int).reshape(shape).T),
                houses=sorted(houses, key=str), lanes=sorted(lanes))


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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('config', type=Path)
    parser.add_argument('roads', type=Path, help='Digiroad folder (shp) or GeoJSON of the WFS layer dr_tielinkki_toim_lk')
    parser.add_argument('tiles', type=Path)
    parser.add_argument('themes', type=Path, help='Folder of unpacked topographic database sheets (shp)')
    parser.add_argument('output', type=Path, help='.mjs module for the game')
    parser.add_argument('--plot', type=Path)
    args = parser.parse_args()
    cfg = json.loads(args.config.read_text(encoding='utf8'))
    road, ids = read_geojson(args.roads, cfg) if args.roads.is_file() else read_road(args.roads, cfg)
    print('Links:', len(ids))
    bounds = road.buffer(cfg['margin']+4*cfg['cell']).bounds
    dem = elevation(args.tiles, cfg, bounds)
    obj, ref, center = pack(road, cfg, dem, read_themes(args.themes, cfg['sheets'], bounds))
    data = json.dumps(obj, separators=(',', ':'), allow_nan=False).encode()
    args.output.write_bytes(b'// Made by tools/stage/build.py. Sources and licences: SOURCES.md.\nexport default '+data+b';\n')
    packed = gzip.compress(args.output.read_bytes(), compresslevel=9, mtime=0)
    print('Module bytes:', args.output.stat().st_size, 'gzip:', len(packed))
    if args.plot:
        compare(ref, center, dem, args.plot)


if __name__ == '__main__':
    main()
