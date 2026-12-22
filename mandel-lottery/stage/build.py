# Joins threejs_stage/parts/*.js (in name order) into one web/scene.js that the browser runs.  python build.py [out=web/scene.js]
import glob, os, sys
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, 'web', 'scene.js')
parts = sorted(glob.glob(os.path.join(here, 'parts', '*.js')))
open(out, 'w', encoding='utf-8').write('\n'.join(open(p, encoding='utf-8').read() for p in parts))
print('built', out, 'from', len(parts), 'parts')
