from datetime import datetime,timedelta
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess,gzip,shutil,tempfile,json,sys,csv
from osgeo import gdal
import numpy as np
gdal.UseExceptions()
PRODUCT='FLASH_CREST_MAXUNITSTREAMFLOW_00.00'
ROOT=f'https://noaa-mrms-pds.s3.amazonaws.com/CONUS/{PRODUCT}/'
def url(t,product=PRODUCT):
    return ROOT.replace(PRODUCT,product)+f'{t:%Y%m%d}/MRMS_{product}_{t:%Y%m%d-%H%M%S}.grib2.gz'
def fetch(t,product=PRODUCT):
    dest=Path(f'cache/{t:%Y%m%d%H%M}.npy')
    if product!=PRODUCT: dest=dest.parent/product/dest.name
    dest.parent.mkdir(exist_ok=True,parents=True)
    if dest.exists(): return dest
    try:
        with tempfile.TemporaryDirectory(dir='cache') as tmp:
            p=Path(tmp)/'grid'
            subprocess.run(['curl','-fsSL','--max-time','60','--retry','2',url(t,product),'-o',str(p)+'.gz'],check=True)
            with gzip.open(str(p)+'.gz') as src,p.open('wb') as out:
                shutil.copyfileobj(src,out)
            ds=gdal.Open(str(p))
            band=ds.GetRasterBand(1)
            if int(band.GetMetadataItem('GRIB_VALID_TIME').split()[0])!=int((t-datetime(1970,1,1)).total_seconds()):
                raise ValueError('unexpected valid time')
            west,dx,a,north,b,dy=ds.GetGeoTransform()
            if west>180: west-=360
            if a or b or abs(dx-.01)>1e-7 or abs(dy+.01)>1e-7:
                raise ValueError('unexpected grid resolution')
            i,j=round((-90-west)/dx),round((33-north)/dy)
            if abs(west+i*dx+90)>.0001 or abs(north+j*dy-33)>.0001:
                raise ValueError('grid misaligned')
            v=band.ReadAsArray(i,j,400,300).astype(float)
            v[(v<0)|(v==band.GetNoDataValue())|~np.isfinite(v)]=np.nan
            np.save(p,v)
            Path(str(p)+'.npy').replace(dest)
            return dest
    except Exception as e:
        print(product,t,e,file=sys.stderr)
        return None
