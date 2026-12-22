"""Download free assets into threejs_stage/assets/ and list them in assets.json + CREDITS.md.

  python get_asset.py search models chair              (Poly Haven; kinds: models, textures, hdris)
  python get_asset.py polyhaven models ArmChair_01 --name chair
  python get_asset.py polyhaven textures brown_planks_03 --name planks
  python get_asset.py polyhaven hdris studio_small_03 --name studio
  python get_asset.py ambientcg Bricks075A --name bricks
  python get_asset.py add chair2 path/to/model.glb --source <page url> --license CC0     (Kenney, Quaternius, any manual download)

--res 1k (default) | 2k | 4k.  Needs internet (run it on your PC).
"""
import argparse, io, json, os, shutil, sys, urllib.parse, urllib.request, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, 'assets')
UA = {'User-Agent': 'stylericks-clipskit/1.0'}
API = 'https://api.polyhaven.com'


def fetch(url):
    if not url.startswith('https://'):
        sys.exit('refusing non-https url: ' + url)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()


def safe(*parts):
    p = os.path.abspath(os.path.join(ROOT, *parts))
    if not p.startswith(ROOT + os.sep):
        sys.exit('unsafe file path: ' + os.path.join(*parts))
    os.makedirs(os.path.dirname(p), exist_ok=True)
    return p


def save(rel, data):
    with open(safe(rel), 'wb') as f:
        f.write(data)
    return rel.replace('\\', '/')


def register(kind, name, value, source, licence):
    path = os.path.join(ROOT, 'assets.json')
    lib = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    lib.setdefault(kind, {})[name] = value
    os.makedirs(ROOT, exist_ok=True)
    json.dump(lib, open(path, 'w', encoding='utf-8'), indent=2)
    with open(os.path.join(ROOT, 'CREDITS.md'), 'a', encoding='utf-8') as f:
        f.write(f'- {name} ({kind}): {source} , {licence}\n')
    print(f'added {kind[:-1]} "{name}"')


def polyhaven(kind, asset, name, res):
    files = json.loads(fetch(f'{API}/files/{urllib.parse.quote(asset)}'))
    source = f'https://polyhaven.com/a/{asset} (Powered by Poly Haven)'
    if kind == 'models':
        g = files['gltf'][res]['gltf']
        main = save(f'{name}/{os.path.basename(urllib.parse.urlparse(g["url"]).path)}', fetch(g['url']))
        for rel, info in g.get('include', {}).items():
            save(f'{name}/{rel}', fetch(info['url']))
        register('models', name, main, source, 'CC0')
    elif kind == 'hdris':
        register('hdris', name, save(f'{name}/sky.hdr', fetch(files['hdri'][res]['hdr']['url'])), source, 'CC0')
    else:
        keys = {k.lower(): k for k in files}
        maps = {}
        for slot, wanted in (('map', ('diffuse', 'diff', 'color')), ('normalMap', ('nor_gl',)), ('roughnessMap', ('rough',))):
            key = next((keys[w] for w in wanted if w in keys), None)
            if key:
                maps[slot] = save(f'{name}/{slot}.jpg', fetch(files[key][res]['jpg']['url']))
        if 'map' not in maps:
            sys.exit('no colour map found; available: ' + ', '.join(files))
        register('textures', name, maps, source, 'CC0')


def ambientcg(asset, name, res):
    z = zipfile.ZipFile(io.BytesIO(fetch(f'https://ambientcg.com/get?file={urllib.parse.quote(asset)}_{res.upper()}-JPG.zip')))
    maps = {}
    for slot, end in (('map', '_Color.jpg'), ('normalMap', '_NormalGL.jpg'), ('roughnessMap', '_Roughness.jpg')):
        member = next((n for n in z.namelist() if n.endswith(end)), None)
        if member:
            maps[slot] = save(f'{name}/{slot}.jpg', z.read(member))
    if 'map' not in maps:
        sys.exit('no colour map in that download')
    register('textures', name, maps, f'https://ambientcg.com/a/{asset}', 'CC0')


def add(name, file, source, licence):
    ext = os.path.splitext(file)[1].lower()
    if ext == '.hdr':
        kind = 'hdris'
    elif ext in ('.glb', '.gltf'):
        kind = 'models'
    else:
        sys.exit('add takes .glb, .gltf or .hdr')
    target = safe(name, os.path.basename(file))
    if ext == '.gltf':   # copy the .bin and textures that sit beside it
        shutil.copytree(os.path.dirname(os.path.abspath(file)), os.path.dirname(target), dirs_exist_ok=True)
    else:
        shutil.copy(file, target)
    register(kind, name, f'{name}/{os.path.basename(file)}', source, licence)


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('cmd', choices=['search', 'polyhaven', 'ambientcg', 'add'])
    a.add_argument('args', nargs='+')
    a.add_argument('--name')
    a.add_argument('--res', default='1k')
    a.add_argument('--source')
    a.add_argument('--license', dest='licence')
    o = a.parse_args()
    if o.cmd == 'search':
        kind, word = o.args[0], ' '.join(o.args[1:]).lower()
        for k, v in json.loads(fetch(f'{API}/assets?t={urllib.parse.quote(kind)}')).items():
            if word in (k + ' ' + v.get('name', '') + ' ' + ' '.join(v.get('tags', []))).lower():
                print(k, '-', v.get('name', ''))
    elif o.cmd == 'polyhaven':
        kind, asset = o.args
        if kind not in ('models', 'textures', 'hdris'):
            sys.exit('kind must be models, textures or hdris')
        polyhaven(kind, asset, o.name or asset, o.res)
    elif o.cmd == 'ambientcg':
        ambientcg(o.args[0], o.name or o.args[0], o.res)
    else:
        if not (o.source and o.licence):
            sys.exit('add needs --source and --license (check the asset page)')
        add(o.args[0], o.args[1], o.source, o.licence)


if __name__ == '__main__':
    main()
