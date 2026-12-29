"""Clip Census county boundaries and primary roads to the map region."""
from osgeo import ogr
from pathlib import Path
import json
ogr.UseExceptions()
def clipped(name):
    ds=ogr.Open('/vsizip/'+str(Path(name+'.zip').resolve()))
    layer=ds.GetLayer()
    layer.SetSpatialFilterRect(-90.4,29.7,-85.3,33)
    bounds=ogr.CreateGeometryFromWkt('POLYGON ((-90.4 29.7,-85.3 29.7,-85.3 33,-90.4 33,-90.4 29.7))')
    result=[]
    for f in layer:
        g=f.GetGeometryRef().Intersection(bounds)
        if g.IsEmpty():continue
        result.append(json.loads(g.ExportToJson(['COORDINATE_PRECISION=5'])))
    return result

if __name__=='__main__':
    with open('counties.js','w') as fp:
        for key,name in [('localCounties','cb_2023_us_county_500k'),('localHighways','tl_2023_us_primaryroads')]:
            geoms=clipped(name)
            print(key,len(geoms))
            fp.write('window.'+key+'='+json.dumps(geoms,separators=(',',':'))+';\n')
