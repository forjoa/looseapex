# Step 3: python tools/voices/publish.py DIR car,car    copies those loops into the game and writes where each one is.
import json,re,shutil,sys
R,cars=sys.argv[1],sys.argv[2].split(','); p='src/audio/voices/loops.ts'; s=open(p).read()
for c in cars:
    d=json.load(open(f'{R}/out/{c}.json')); shutil.copy(f'{R}/out/{c}.mp3','src/audio/voices/'); o=f'  {c}: {{\n'
    for l in ('on','off'): o+=f'    {l}: ['+', '.join(f'[{m[4]:.2f}, {m[2]/d["sr"]:.6f}, {m[3]/d["sr"]:.6f}]' for m in d['loops'] if m[0]==l)+'],\n'
    o+='  },\n'; s=re.sub(rf'  {c}: \{{\n.*?\n  \}},\n','',s,flags=re.S); s=s[:s.rindex('}')]+o+'}\n'
open(p,'w').write(s)
