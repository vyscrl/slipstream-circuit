import base64,json,os,sys
d,out=sys.argv[1:]
o={}
for f in sorted(os.listdir(d)):
    k,slot=f.rsplit('.',1)[0].split('_'); mime='webp' if f.endswith('webp') else 'jpeg'
    o.setdefault('f'+k[:3],{})[slot]='data:image/%s;base64,'%mime+base64.b64encode(open(os.path.join(d,f),'rb').read()).decode()
open(out,'w').write("'use strict';\n// Photo-scanned building facades from ambientCG (CC0, ambientcg.com): Facade002, 018B-025B. Embedded so file:// works.\nconst FACADE_TEX = "+json.dumps(o)+";\n")
