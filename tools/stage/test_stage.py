import json
from pathlib import Path
import unittest

import numpy as np
from shapely import LineString
from build import pack, select

HERE = Path(__file__).parent
CFG = json.loads((HERE/'ouninpohja.json').read_text())
MODULE = (HERE.parent.parent/'v09'/'ouninpohja.mjs').read_text()
STAGE = json.loads(MODULE[MODULE.index('export default ')+15:].rstrip().rstrip(';'))
# Coordinates and heights are stored as differences, one axis after another.
ROAD = np.cumsum(np.array(STAGE['road']).reshape(3, -1), axis=1).T/100
SHAPE = (STAGE['rows'], STAGE['columns'])


def table(key):
    return np.cumsum(np.array(STAGE[key]).reshape(SHAPE), axis=1)


class ImportTest(unittest.TestCase):
    def test_fragment_order_and_direction(self):
        road = {'b':LineString([(2700,0),(1100,0)]),'a':LineString([(0,0),(1100,0)])}
        config = {**CFG, 'runout':60, 'from':[100,0], 'to':[2600,0]}
        section = select(road, config)
        self.assertEqual(section.bounds, (40,0,2660,0))
        other = select(dict(reversed(road.items())), {**config,'from':[2600,0],'to':[100,0]})
        self.assertEqual(section.reverse(), other)
        stage, _, _ = pack(section, config, lambda xy: np.full(len(xy), 150.0))
        road = np.cumsum(np.array(stage['road']).reshape(3, -1), axis=1).T
        self.assertEqual(road[stage['start']].tolist(), [-125000,0,15000])
        self.assertEqual(road[stage['finish']].tolist(), [125000,0,15000])

    def test_no_invented_connections(self):
        cfg = {**CFG,'runout':60,'from':[100,0],'to':[2600,0]}
        with self.assertRaises(ValueError):
            select({'a':LineString([(0,0),(800,0)]),'b':LineString([(801,0),(2800,0)])}, cfg)

    def test_packed_geometry(self):
        s = STAGE
        self.assertEqual(s['version'], 2)
        for key, index in [('from','start'),('to','finish')]:
            self.assertLess(np.linalg.norm(ROAD[s[index],:2]+s['origin']-CFG[key]),2)
        race = ROAD[s['start']:s['finish']+1]
        self.assertTrue(2490 < LineString(race).length < 2501)
        self.assertLess(np.max(np.abs(np.diff(race[:,2]))/np.linalg.norm(np.diff(race[:,:2],axis=0),axis=1)), .16)
        self.assertTrue(120 < min(race[:,2]) < 123 and 177 < max(race[:,2]) < 180)

    def test_strip_never_folds_and_land_reaches_past_it(self):
        s = STAGE
        p = ROAD[:,:2]
        t = np.gradient(p,axis=0)
        side = t[:,::-1]*[1,-1]/np.linalg.norm(t,axis=1)[:,None]
        edges = []
        for lateral in (-42,42):
            q = p+side*lateral
            edges.append(q)
            self.assertGreater(np.min(np.sum(np.diff(q,axis=0)*np.diff(p,axis=0),axis=1)),0)
        self.assertTrue(LineString(np.vstack([edges[0],edges[1][::-1],edges[0][0]])).is_simple)
        low = np.array([s['x'],s['z']])
        high = low+np.array([s['columns']-1,s['rows']-1])*s['cell']
        self.assertTrue((p.min(0)-low >= CFG['margin']-s['cell']).all() and (high-p.max(0) >= CFG['margin']-s['cell']).all())

    def test_tables(self):
        heights, cover, shore = table('heights')/10, table('cover'), table('shore')/2
        self.assertTrue(90 < heights.min() and heights.max() < 230)
        self.assertEqual(set(np.unique(cover)) - {0,1,2,3,4}, set())
        # Still water is level: neighbouring cells well inside a lake differ by nothing to speak of.
        inside = (shore[:,1:] > 8) & (shore[:,:-1] > 8)
        self.assertTrue(inside.any())
        self.assertLess(np.abs(np.diff(heights,axis=1))[inside].max(), .25)
        # The road is on dry land and close to the height of the land around it.
        i = np.round((ROAD[:,0]-STAGE['x'])/STAGE['cell']).astype(int)
        j = np.round((ROAD[:,1]-STAGE['z'])/STAGE['cell']).astype(int)
        self.assertLessEqual(shore[j,i].max(), 0)
        self.assertLess(np.abs(heights[j,i]-ROAD[:,2]).max(), 3)


if __name__ == '__main__':
    unittest.main()
