# Shared by the voice scripts: paths, the texts, and how a caption is written for the model.
import os, json, sys
HERE = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/')
HF = os.environ.get('VOICE_HF', HERE + '/hf')  # where the measuring models are kept
LINES = {k: v for k, v in json.load(open(os.path.join(HERE, 'lines.json'), encoding='utf8')).items() if k != '_'}
def spoken(name):  # Iver is Norwegian: EE-ver. The model reads it the English way unless it is spelled out.
    return LINES[name]['cap'].replace('|', ' ').replace('Iver', 'Eever')
def path(*p):
    q = os.path.join(HF, *p[1:]) if p[0] == 'hf' else os.path.join(HERE, *p); os.makedirs(os.path.dirname(q), exist_ok=True); return q
def model(repo):  # the folder with the weights, so nothing goes online while generating
    import glob; return glob.glob(os.path.join(HF, 'hub/models--' + repo.replace('/', '--') + '/snapshots/*/'))[0].replace('\\', '/').rstrip('/')
