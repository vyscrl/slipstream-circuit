import base64,json,os,sys
d,out=sys.argv[1:]
o={}
for f in sorted(os.listdir(d)):
    k,slot=f.rsplit('.',1)[0].split('_'); mime='webp' if f.endswith('webp') else 'jpeg'
    o.setdefault('f'+k[:3],{})[slot]='data:image/%s;base64,'%mime+base64.b64encode(open(os.path.join(d,f),'rb').read()).decode()
os.makedirs(out,exist_ok=True) # one file per facade, so a city downloads only its own
for k,v in o.items():
    open(os.path.join(out,k+'.js'),'w').write('// %s from ambientCG (CC0)\n(window.FACADE_TEX = window.FACADE_TEX || {}).%s = %s;\n'%(k,k,json.dumps(v)))
