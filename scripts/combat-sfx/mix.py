"""Build the element banks from generate.py takes. Times in seconds, rates relative to the source."""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

ROOT = Path(__file__).resolve().parents[2]
SR = 44100
# In/out points hand selected on take 0. Adjacent sounds in a take have separate names.
CUTS = {
    'splash': (.014, .47), 'jet': (.03, .79), 'wave': (.19, 1.26), 'drop': (.08, .4),
    'bubble': (.075, .63), 'ice': (.12, .68), 'crack': (.705, 1.1), 'crystal': (.15, .75),
    'chime': (0, 1.25), 'bloom': (.04, 1.23), 'bell': (0, 1.45), 'harp': (0, 1.25),
    'swing': (.043, .27), 'air': (.37, .69), 'lash': (.05, .24), 'whip': (.45, .68),
    'blade': (.02, .52), 'steel': (.078, .87), 'gust': (.18, .93), 'leaves': (.31, .84),
    'twister': (.04, 1.91), 'flame': (.22, 1.5), 'burn': (.015, .96), 'ember': (.275, .74),
    'boom': (0, 1.47), 'arc': (.19, .76), 'zap': (.51, .74), 'spark': (.012, .135),
    'bolt': (.025, 1.73), 'charge': (0, 1.17), 'warp': (.045, 1.2), 'void': (.42, 1.29),
    'pull': (1.08, 1.72), 'rift': (0, .86), 'rock': (0, .93), 'split': (0, .72),
    'chip': (.38, .66), 'punch': (.62, .82), 'slam': (.05, .86),
}


def read_layers(folder):
    takes = {}
    for key, (a, b) in CUTS.items():
        name = dict(crack='ice', whip='lash', zap='arc', chip='split').get(key, key)
        data, rate = sf.read(folder / (name + '0.flac'), always_2d=True)
        assert rate == SR
        takes[key] = data[round(a*SR):round(b*SR)].mean(axis=1)
    return takes


def level(x):
    # Short term level with mild extra weight for bright, fatiguing transients.
    y = signal.sosfilt(signal.butter(1, 1450, 'highpass', fs=SR, output='sos'), x, axis=0)
    energy = (x*x + 2.5*y*y).reshape(len(x), -1).mean(axis=1)
    width = min(len(x), round(SR*.075))
    sums = np.r_[0, np.cumsum(energy)]
    return np.sqrt((sums[width:] - sums[:-width]).max()/width)


def layer(name, at=0, rate=1, gain=1, length=None, pan=0):
    return name, at, rate, gain, length, pan


def render(layers, duration, target, takes):
    out = np.zeros((round(duration*SR), 2))
    for key, at, rate, gain, length, pan in layers:
        source = takes[key]
        if rate < 0:
            source = source[::-1]
        start = round(at*SR)
        n = min(int(len(source)/abs(rate)), len(out)-start, round((length or duration)*SR))
        # Band limit before changing pitch. Leave the bright material softer than the body.
        cutoff = 8400 if key in ('arc','zap','jet','steel','blade','rift','ember','crack','spark') else 13300
        filt = signal.butter(3, [45, min(19200, cutoff/abs(rate))], 'band', fs=SR, output='sos')
        x = signal.sosfilt(filt, source)
        x = np.interp(np.arange(n)*abs(rate), np.arange(len(x)), x)
        t = np.arange(n)/SR
        x *= np.minimum(1,t/.0025)*np.minimum(1,(t[-1]-t)/min(t[-1]*.27,.125))**1.6
        x *= gain/level(x)
        out[start:start+n] += x[:,None]*np.sqrt([1-pan,1+pan])
    # Short asymmetric reflections, with a centered direct sound for mono devices.
    for side, delay in enumerate((.027, .039)):
        d = round(delay*SR)
        out[d:,side] += out[:-d,1-side]*.13
    t = np.arange(len(out))/SR
    out *= np.minimum(1,(t[-1]-t)/min(.11, duration*.22))[:,None]**2
    out = np.tanh(out*(target/level(out))/.72)*.72
    return out


def score():
    s = layer
    banks = {}
    def put(key, duration, *layers, level=None):
        if level is None:
            level = dict(E=.215, R=.23, Q=.245, heavy=.158, reaction=.165, contact=.116,
                         channel=.128, release=.238, basic4=.208).get(key, .175)
        bank[key] = (layers, duration, level)

    def combo(material, second, lift, fourth):
        put('basic1', .255, s('swing',0,1.22,.64), *material)
        put('basic2', .32, s('whip',.015,.93,.7,pan=-.16), *second)
        put('basic3', .36, s('air',0,1.2,.73), s('lash',.105,1.07,.46), *lift)
        put('basic4', .495, s('swing',0,.72,.75), s('slam',.105,1.19,.62), *fourth)

    def hits(light, heavy, reaction):
        put('contact',.175,s('punch',0,1.35,.66),s(light,.005,1.28))
        put('heavy',.325,s('slam',0,1.22,.68),s(heavy,.008,.87),s(light,.025,.94,.56))
        put('reaction',.405,s('punch',0,.86,.75),s(reaction,0,1.09),s(light,.077,1.16,.65,pan=.2))

    banks['water'] = bank = {}
    combo([s('drop',.015,1.18),s('jet',.03,1.36,.68)],
          [s('splash',.052,1.05),s('bubble',.02,1.55,.74)],
          [s('jet',0,1.16),s('bubble',.08,1.62),s('drop',.168,1.5,.66)],
          [s('wave',0,1.6,.84),s('splash',.112,.71),s('bubble',.138,.91,.86)])
    put('E',.585,s('bubble',0,.88),s('swing',0,.75,.71),s('jet',.055,.85,.77),s('drop',.24,1.41,.6))
    put('R',.91,s('splash',0,.91),s('flame',0,1.35,.52),s('wave',.008,1.06),
        s('jet',.12,.79,.79,pan=-.34),s('bubble',.29,.86,.61,pan=.34))
    put('Q',1.24,s('drop',0,.72),s('pull',0,1.65,.61),s('bloom',.018,1.17,.6),s('crystal',.34,.82,.8),
        s('chime',.35,.61,.53),s('wave',.395,-1.4,.37))
    put('open',.62,s('ice'),s('bubble',.014,.75,.76),level=.112)
    for i, r in enumerate([.87,1.04,1.31,1.55]):
        put('drop'+str(i+1),.34,s('drop',0,r),s('harp',.012,r*1.26,.59),level=.123)
    put('burst',.92,s('crack'),s('slam',0,.84),s('wave',0,1.05),s('rift',.06,.95,.7),s('jet',.13,.88,.65),level=.235)
    put('channel',.48,s('jet',0,1.12),s('ice',.02,1.18,.93),s('crystal',.095,1.34,.52))
    hits('splash','bubble','jet')

    banks['wind'] = bank = {}
    combo([s('blade',0,1.35,.76),s('gust',0,2,.36)],
          [s('gust',0,1.58),s('blade',.08,.94,.48,pan=.24)],
          [s('swing',0,1.1),s('blade',.093,1.37,.78),s('leaves',0,1.77,.58)],
          [s('gust',0,1.21),s('steel',.095,.81,.65),s('whip',.086,.75,.74)])
    put('E',.46,s('lash',0,.9),s('gust',0,1.48),s('air',.067,.93,1.2),s('leaves',.02,1.38,.62))
    put('R',.79,s('swing'),s('blade',.01,1.21),s('whip',.096,.89,.68,pan=-.3),s('gust',.14,-1.48,.71),
        s('blade',.392,.86,.8,pan=.31),s('air',.33,.91))
    put('Q',1.62,s('gust',0,1.18),s('twister',0,1.1),s('wave',.31,.85,.68),
        *[s('air',t,1.06-i*.08,.76,pan=(-1)**i*.38) for i,t in enumerate([.023,.38,.73,1.06])])
    put('channel',.52,s('leaves',0,1.24),s('gust',0,1.33,.7),s('harp',.11,1.49,.39))
    hits('lash','blade','leaves')

    banks['fire'] = bank = {}
    combo([s('burn',0,1.6,.93),s('ember',.01,1.33,.84)],
          [s('flame',0,1.85),s('ember',.068,1.37,.83)],
          [s('burn',0,1.25),s('flame',.045,1.54,.91),s('spark',.069,.8,.74)],
          [s('burn',0,.98),s('boom',.109,1.31,.81),s('ember',.131,.92,.97)])
    put('E',.51,s('ember'),s('burn',0,1.13,.91),s('flame',0,1.29,1.1),s('whip',.025,.78,.64))
    put('R',1.03,s('boom',0,.95),s('burn',0,1.12),s('rock',.005,.92,.69),s('flame',.17,1.32,.87),
        *[s('ember',t,r,.63,pan=p) for t,r,p in [(.24,1.41,-.44),(.43,1.16,.4),(.61,.89,-.12)]])
    put('Q',1.49,s('charge',0,.84,.65),s('burn',.02,.78),s('flame',.29,.75),s('ember',.19,.77,.71),s('pull',.43,.71,.76))
    put('fall',1.84,s('burn',0,.63,.75),s('flame',.15,.5,.95),s('ember',.39,.73,.53),
        s('pull',.84,.69,.96),s('gust',1.38,1.12,.85),level=.184)
    put('release',1.14,s('boom',0,.82,1.2),s('burn',0,.81,.92),s('rock',.015,.91,.86),s('ember',.145,.83),s('bolt',.05,1.18,.62))
    put('channel',.51,s('burn',0,1.25),s('ember',.018,1.02,.68))
    hits('ember','burn','boom')

    banks['volt'] = bank = {}
    combo([s('zap',0,1.06,.88),s('charge',0,1.53,.81),s('steel',.012,1.34,.48,.14)],
          [s('spark',0,.92),s('arc',0,1.65,.84),s('bolt',.047,1.73,.45),s('blade',.045,1.22,.47)],
          [s('charge',0,1.91,.88),s('zap',.026,.78,.75),s('spark',.19,1.13,.6),s('steel',.064,1.62,.53)],
          [s('zap',0,.86),s('bolt',.025,1.3),s('arc',.116,1.5,.71),s('steel',.08,.82,.45)])
    put('E',.69,s('zap',0,.75),s('bolt',0,1.17,1.12),s('spark',.073,.87),s('slam',.036,1.1,.7))
    put('R',.58,s('charge',0,1.52,.76),*[s('zap',i*.104,r,1,.162,(-1)**i*.32) for i,r in enumerate([1.35,1.11,.99,.79])],
        s('bolt',.31,1.69,.71))
    put('Q',1.88,s('charge',0,.83,.78),s('bolt',0,.85),s('boom',1.2,1.07),
        *[s('zap',i*.30,r,.96,pan=(-1)**i*.32) for i,r in enumerate([.74,1.18,.91,1.24,.66])],
        s('bolt',.61,1.28,.78),s('arc',1.22,.92,.83))
    put('channel',.42,s('charge',0,1.6,.7),s('zap',0,1.07),s('spark',.081,.93,.57))
    hits('spark','zap','arc')

    banks['dark'] = bank = {}
    combo([s('void',.005,2.6),s('warp',0,2.32,1,.2)],
          [s('warp',0,2.25),s('crack',.071,.75,.42)],
          [s('void',0,2.18),s('blade',.126,.56,.49),s('warp',0,-2.3,.68)],
          [s('void',0,1.67),s('rift',.12,.52,.69),s('warp',.032,1.73)])
    put('E',.61,s('warp',0,1.64),s('swing',0,.72,.69),s('void',0,1.52,.85),s('crack',.264,.68,.58))
    put('R',1.31,s('warp',0,1.54,.63,.58),*[s('blade',i*.075,1.8-i*.14,.56,.14,(-1)**i*.3) for i in range(7)],
        s('rift',.765,.73),s('boom',.765,1.15),s('void',.766,1.35,.72))
    put('Q',1.68,s('warp',0,.72),s('void',.12,.61,.96),s('rock',0,-.79,.54),s('lash',0,.48,.55),s('bloom',.11,-.81,.42))
    put('release',.93,s('boom'),s('rift',0,.59,.81),s('warp',.012,-1.21),s('chip',.12,.71,.91))
    put('channel',.51,s('warp',0,1.78),s('pull',0,1.39,.7))
    put('throw',.39,s('whip',0,.65),s('warp',0,-2.27,.78))
    hits('crack','rift','warp')

    banks['stone'] = bank = {}
    put('E',.59,s('split',0,1.54),s('swing',0,.65),s('rock',.08,1.12),s('slam',.098,.88,1.12))
    put('R',1.04,s('slam'),s('rock',0,.78),*[s('chip',i*.103,1.43-i*.11,.82,pan=.08*i-.24) for i in range(7)],
        s('boom',.602,1.36,.78))
    put('Q',.91,s('steel',0,.77),s('air',0,.71),s('pull',.02,.79,.88),s('bell',.062,.57,.41))
    put('release',.86,s('blade',0,.78),s('whip',0,.68),s('boom',.055,.91),s('split',.045,1.08),s('rift',.102,.72,.56))
    put('channel',.51,s('split',0,.91,.82),s('pull',0,1.39),s('rock',0,-1.06,.78))
    put('smash',.64,s('slam',0,.91),s('rock'),s('boom',0,1.06,.85),s('chip',.12,.86,.71))
    hits('chip','rock','split')

    banks['forms'] = bank = {}
    for i, r in enumerate((1.22,1.03,.91,.73)):
        put('slash'+str(i+1),.31+i*.073,s('swing',0,r),s('blade',i*.042,r),s('steel',.054+i*.048,r,.45))
    put('cut',.23,s('whip',0,1.18),s('steel',.007,1.41,.82))
    put('draw',.67,s('steel'),s('gust',0,1.27,.78),s('bloom',0,1.5,.51))
    put('seal',1.15,s('bell',0,.52),s('bloom',0,1.07,.71),s('flame',0,1.07,.92),level=.208)
    put('break',.74,s('rift'),s('slam'),s('bell',0,.64,.62),s('gust',0,1.13,.69),level=.211)
    put('frost',.46,s('ice',0,1.43),s('chime',.025,.81,.67),s('air',0,1.11,.69))
    put('icicle',.36,s('jet',0,1.29,.49),s('crack',0,1.45),s('crystal',.027,1.26,.92))
    put('fall',.61,s('crack',0,.76),s('rift',.02,1.03,.84),s('slam',0,1.17,.9))
    put('petal',.32,s('leaves',0,1.68),s('air',0,1.37,.86),level=.113)
    put('note',.71,s('harp'),s('crystal',.02,.9,.31),level=.143)
    for voices in range(1,4):
        put('chord'+str(voices),.86,s('gust',0,1.51,.38),
            *[s('harp',i*.047,r) for i,r in enumerate([1,1.2,1.5,2][:voices+1])],level=.155+.012*voices)
    put('finale',1.27,s('bloom',0,.88,.7),s('slam',0,.84,.7),*[s('harp',i*.046,r,.75) for i,r in enumerate([.75,1,1.2,1.5,2])])
    put('guard',.22,s('steel',0,.83),s('punch',.005,.85),level=.127)
    put('shatter',.39,s('rift',0,.79),s('rock',.01,1.27,.73),s('slam',0,1.37,.77),level=.165)
    return banks


if __name__ == '__main__':
    takes = read_layers(Path(sys.argv[1]))
    regions = {}
    for element, bank in score().items():
        regions[element] = {}
        data = []
        offset = 0
        for name, (layers, duration, target) in bank.items():
            samples = render(layers, duration, target, takes)
            regions[element][name] = [round(offset/SR,6), round(len(samples)/SR,6)]
            pad = np.zeros((round(SR*.07), 2))
            data.extend([samples, pad])
            offset += len(samples)+len(pad)
        path = ROOT/'public/audio/elements'/f'{element}.ogg'
        # Keep native Vorbis encoder calls small enough for the Windows thread stack.
        with sf.SoundFile(path, 'w', SR, 2, subtype='VORBIS') as stream:
            for part in data:
                stream.write(part)
        decoded, rate = sf.read(path)
        assert rate == SR and len(decoded) == offset and np.max(abs(decoded)) < .95
        print(element, len(bank), path.stat().st_size, round(abs(decoded).max(),3))
    (ROOT/'src/audio/element-clips.json').write_text(json.dumps(regions,indent=2)+'\n',encoding='utf8')
