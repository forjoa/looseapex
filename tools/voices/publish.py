# Step 3: python tools/voices/publish.py DIR    copies the loops into the game and writes where each one is.
import json,shutil,sys
R=sys.argv[1]; p='src/audio/voices/loops.ts'; s=open(p).read(); o=s[:s.index('  crossover: {')]
for c in ['crossover','boxer','coupe','hatch','truck','bike']:
    d=json.load(open(f'{R}/out/{c}.json')); shutil.copy(f'{R}/out/{c}.mp3','src/audio/voices/'); o+=f'  {c}: {{\n'
    for l in ('on','off'): o+=f'    {l}: ['+', '.join(f'[{m[4]:.2f}, {m[2]/d["sr"]:.6f}, {m[3]/d["sr"]:.6f}]' for m in d['loops'] if m[0]==l)+'],\n'
    o+='  },\n'
open(p,'w').write(o+'}\n')
