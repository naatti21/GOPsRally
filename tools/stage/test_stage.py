import gzip
import json
from pathlib import Path
import unittest

import numpy as np
from shapely import LineString
from build import pack, select

HERE = Path(__file__).parent
CFG = json.loads((HERE/'ouninpohja.json').read_text())
STAGE = json.loads(gzip.decompress((HERE/'ouninpohja.stage').read_bytes()))


class ImportTest(unittest.TestCase):
    def test_fragment_order_and_direction(self):
        road = {'b':LineString([(2700,0),(1100,0)]),'a':LineString([(0,0),(1100,0)])}
        config = {**CFG, 'from':[100,0], 'to':[2600,0]}
        section = select(road, config)
        self.assertEqual(section.bounds, (40,0,2660,0))
        other = select(dict(reversed(road.items())), {**config,'from':[2600,0],'to':[100,0]})
        self.assertEqual(section.reverse(), other)
        stage, _, _ = pack(section, config, lambda xy: np.full(len(xy), 150.0))
        self.assertEqual(stage['road'][stage['start']], [-125000,0,15000])
        self.assertEqual(stage['road'][stage['finish']], [125000,0,15000])

    def test_no_invented_connections(self):
        cfg = {**CFG,'from':[100,0],'to':[2600,0]}
        with self.assertRaises(ValueError):
            select({'a':LineString([(0,0),(800,0)]),'b':LineString([(801,0),(2800,0)])}, cfg)

    def test_packed_geometry(self):
        s = STAGE
        p = np.array(s['road'])/100
        self.assertEqual(s['version'], 1)
        for key, index in [('from','start'),('to','finish')]:
            self.assertLess(np.linalg.norm(p[s[index],:2]+s['origin']-CFG[key]),2)
        race = p[s['start']:s['finish']+1]
        self.assertTrue(2490 < LineString(race).length < 2501)
        self.assertLess(np.max(np.abs(np.diff(race[:,2]))/np.linalg.norm(np.diff(race[:,:2],axis=0),axis=1)), .15)
        self.assertTrue(120 < min(race[:,2]) < 123 and 177 < max(race[:,2]) < 180)

    def test_strip_and_bilinear_coverage_both_ways(self):
        s = STAGE
        grid = {}
        for j,i,*run in s['rows']:
            for offset,h in enumerate(run):
                self.assertNotIn((i+offset,j),grid)
                grid[i+offset,j] = h
        for sign in (-1,1):
            p = np.array(s['road'][::sign])[:,:2]/100
            t = np.gradient(p,axis=0)
            side = t[:,::-1]*[1,-1]/np.linalg.norm(t,axis=1)[:,None]
            edges = []
            for lateral in (-42,42):
                q = p+side*lateral
                edges.append(q)
                self.assertGreater(np.min(np.sum(np.diff(q,axis=0)*np.diff(p,axis=0),axis=1)),0)
            self.assertTrue(LineString(np.vstack([edges[0],edges[1][::-1],edges[0][0]])).is_simple)
            for x,y in np.floor((p[:,None,:]+side[:,None,:]*np.arange(-42,43)[None,:,None])/s['cell']).astype(int).reshape(-1,2):
                if not all((x+i,y+j) in grid for i in [0,1] for j in [0,1]):
                    self.fail(f'Missing terrain sample near {x},{y}')


if __name__ == '__main__':
    unittest.main()
