"""export.py car : cameras and curves, rounded, to the repository."""
import json,sys
r=lambda o,n:[r(x,n) for x in o] if isinstance(o,(list,tuple)) else {k:r(v,n) for k,v in o.items()} if isinstance(o,dict) else round(o,n) if isinstance(o,float) else o
c=sys.argv[1];J=json.load(open(c+'.json'));K=json.load(open(f'K_{c}.json'));json.dump(dict(photos=J['file'],size=J['size'],cams=r(J['cams'],6),curves=r(K,4)),open(f'../measured/{c}.json','w'),separators=(',',':'))
