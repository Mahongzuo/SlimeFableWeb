"""Render deterministic elemental Foley banks, their sample regions and a listening reel."""
import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[1]
RATE = 32000
BANKS = ROOT / 'public/audio/elements'
PREVIEW = ROOT / 'qa/evidence/element-action-audio.m4a'
ELEMENTS = ['water', 'wind', 'fire', 'volt', 'dark', 'stone']
BASICS = ['basic1', 'basic2', 'basic3', 'basic4']
SKILLS = ['E', 'R', 'Q']

# Each stroke specifies its entry time, duration, pitch ratio, and relative force.
# Negative pitch ratios reverse the gesture's envelope and pitch movement.
def stroke(at, seconds, pitch=1, force=1):
    return at, seconds, pitch, force


def trail(times, seconds, first, last, force=.7):
    return [stroke(at, seconds, pitch, force) for at, pitch in zip(times, np.linspace(first, last, len(times)))]


SCORES = {
    'water': [
        [stroke(0,.14,1.24),stroke(.07,.09,1.65,.42)],                     # flying droplet
        [stroke(0,.20,-.88),stroke(.09,.21,1.12,.82)],                    # horizontal sweep
        trail([0,.065,.13],.16,.66,1.52),                        # rising spring
        [stroke(0,.17,-.74,.78),stroke(.12,.29,.61),stroke(.20,.12,1.55,.5)], # wave slap
        [stroke(0,.24,-.67),stroke(.16,.22,1.65),stroke(.24,.13,1.24,.5)],    # bubble prison
        [stroke(0,.32,-.58),stroke(.22,.39,.71),stroke(.41,.32,.92,.55)],     # spreading ring
        [stroke(0,.24,1.53),stroke(.21,.55,-1.04,.76),stroke(.62,.31,.56,.56)], # time suspension
    ],
    'wind': [
        [stroke(0,.13,1.28)], [stroke(0,.18,-.88)], [stroke(0,.11,.84),stroke(.065,.15,-1.32,.8)],
        [stroke(0,.26,-.74),stroke(.15,.16,1.18,.68)],
        [stroke(0,.09,-1.37),stroke(.045,.28,.62)],                       # dash past listener
        [stroke(0,.17,1.22),stroke(.055,.15,1.48,.5),stroke(.29,.23,-.91)],  # outward and returning blades
        trail([0,.14,.32,.53],.32,-.62,-1.08,.87),              # revolving funnel
    ],
    'fire': [
        [stroke(0,.13,1.32)], [stroke(0,.10,1.13),stroke(.065,.14,.94,.83)],
        [stroke(0,.26,-.88),stroke(.18,.15,1.45,.48)],
        [stroke(0,.10,-1.4,.6),stroke(.08,.31,.60)],
        [stroke(0,.13,1.43),stroke(.07,.22,-1.13,.67)],                  # thrown ember
        [stroke(0,.37,-.78),*trail([.25,.33,.46],.12,1.63,1.02,.55)], # eruption and cinders
        [stroke(0,.36,-1.04,.68),stroke(.33,.41,.53),stroke(.44,.28,.77,.55)], # falling fire and impact
    ],
    'volt': [
        [stroke(0,.12,1.36)], [stroke(0,.085,1.12),stroke(.075,.09,1.44,.75)],
        trail([0,.056,.12],.10,.88,1.30,.86), [stroke(0,.13,-1.04),stroke(.09,.22,.62)],
        [stroke(0,.08,1.55),stroke(.048,.29,.65)],                       # single strike and round thunder
        trail([0,.09,.20,.34],.13,1.52,.88,.9),                # jumping chain
        [*trail([0,.14,.26,.43,.62],.18,1.22,.69,.90),stroke(.68,.28,.53,.65)],
    ],
    'dark': [
        [stroke(0,.16,-1.28)], [stroke(0,.105,-.86),stroke(.09,.12,1.09,.84)],
        [stroke(0,.23,-1.51),stroke(.18,.10,.95,.59)], [stroke(0,.19,-.72),stroke(.15,.23,.72)],
        [stroke(0,.23,-1.36),stroke(.18,.16,.83)],                      # creeping shadow and closing claw
        [*trail([0,.073,.154],.095,1.65,1.11),stroke(.36,.25,.67)], # rifts, pause, fracture
        [stroke(0,.59,-.70),stroke(.18,.51,-1.16,.53),stroke(.53,.32,.75,.65)], # accretion
    ],
    'stone': [
        [stroke(0,.10,-1.27,.65),stroke(.08,.26,.92)],                   # uppercut
        trail([0,.074,.15,.233,.322,.42,.54],.14,.74,1.35,.88), # seven stone ridges
        [stroke(0,.15,.65),stroke(.10,.43,-1.65,.65)],                   # tension at cleave aiming entry
    ],
}


def filtered(samples, low, high):
    sos = butter(3, [low, high], btype='bandpass', fs=RATE, output='sos')
    result = sosfilt(sos, samples)
    return result / max(.001, np.sqrt(np.mean(result**2)))


def gesture(element, duration, pitch, rng):
    t = np.arange(round(duration*RATE)) / RATE
    u = t/duration
    progress = 1-u if pitch < 0 else u
    ratio = abs(pitch)
    noise = rng.normal(size=t.size)

    def resonator(start, end, harmonic=1, vibrato=0):
        hz = start * (end/start)**progress * ratio
        phase = np.cumsum(hz) * (2*np.pi/RATE)
        return np.sin(harmonic*phase + vibrato*np.sin(2*np.pi*t*31))

    def breath(lo, hi):
        return filtered(noise, lo*ratio, hi*ratio)

    if element == 'water':
        # Rounded bubble chirps over a soft, fine spray.
        body = .70*resonator(245,458) + .13*resonator(245,458,1.92)
        body += .24*breath(280,1320) * (.35+.65*progress)
    elif element == 'wind':
        low, high = breath(150,660), breath(580,1650)
        body = (.81-.55*progress)*low + (.12+.51*progress)*high
        body += .12*resonator(205,325)
    elif element == 'fire':
        flicker = (.5+.5*np.sin(2*np.pi*(26*t+13*t*t)))**3
        body = .80*np.tanh(breath(95,720)*(.7+.65*flicker)) + .26*resonator(156,73)
        body += .15*flicker*breath(690,1510)
    elif element == 'volt':
        pulses = (.5+.5*np.cos(2*np.pi*(42*t+18*t*t)))**2
        body = (.42+.38*pulses)*resonator(285,128,vibrato=.85)
        body += .27*pulses*breath(360,1450) + .26*resonator(135,79)
    elif element == 'dark':
        body = .53*resonator(166,86) + .31*resonator(166,86,1.52)
        body += .22*breath(110,470) * (.55+.45*np.cos(2*np.pi*t*7))
    else:
        body = .56*breath(100,590)*np.exp(-3*progress) + .48*resonator(188,86)
        body += .18*resonator(242,184,1.47)*np.exp(-4*progress)
    # Smooth onset even on short strikes. Reversed strokes swell, never click off.
    attack = .016 if element in ('water','volt','stone') else .028
    decay = np.exp(-2.65*progress)
    boundary = np.minimum(1,t/attack)**2 * np.minimum(1,(duration-t)/.028)**2
    return body * decay * boundary


def render(element, strokes, rng, rms):
    end = max(at+seconds for at,seconds,_,_ in strokes)
    audio = np.zeros(round((end+.075)*RATE))
    for at,seconds,pitch,force in strokes:
        voice = gesture(element, seconds, pitch, rng)
        i = round(at*RATE)
        audio[i:i+voice.size] += force*voice
    # One small room reflection; retain a clear, short tail on fast combos.
    delay = round(.034*RATE)
    audio[delay:] += audio[:-delay]*.11
    audio = sosfilt(butter(4,2150,btype='lowpass',fs=RATE,output='sos'),audio)
    active = audio[:round(end*RATE)]
    audio *= min(rms / max(.001,np.sqrt(np.mean(active**2))), .48/max(.001,np.max(np.abs(audio))))
    return audio


def generate():
    BANKS.mkdir(parents=True,exist_ok=True)
    PREVIEW.parent.mkdir(parents=True,exist_ok=True)
    regions, reel = {}, []
    for idx,element in enumerate(ELEMENTS):
        names = ([] if element=='stone' else BASICS)+SKILLS
        scores = dict(zip(names,SCORES[element],strict=True))
        if element!='stone':
            scores.update(contact=[stroke(0,.105,.85)], heavy=[stroke(0,.19,.62),stroke(.045,.12,.9,.45)],
                          reaction=[stroke(0,.14,1.16),stroke(.09,.18,.77,.78)])
        parts, offset, bank = [], 0, {}
        regions[element] = {}
        for i,(name,score) in enumerate(scores.items()):
            rms = .10 if name in SKILLS else .080 if name in BASICS else .055
            wave = render(element,score,np.random.default_rng(4109+idx*101+i),rms)
            regions[element][name] = [offset/RATE,len(wave)/RATE]
            gap = np.zeros(round(.065*RATE))
            parts.extend((wave,gap));offset += len(wave)+len(gap)
        file = BANKS/(element+'.ogg')
        sf.write(file,np.concatenate(parts),RATE,subtype='VORBIS')
        # The audition uses the encoded regions shipped in the game.
        decoded,rate = sf.read(file)
        assert rate==RATE
        for name,(at,length) in regions[element].items():
            clip = decoded[round(at*RATE):round((at+length)*RATE)]
            assert np.max(np.abs(clip))<.55 and np.sqrt(np.mean(clip**2))>.02
            bank[name] = clip
        for name in names:
            reel.extend([bank[name],np.zeros(round((.43 if name in SKILLS else .095)*RATE))])
        reel.append(np.zeros(round(.65*RATE)))
    manifest=ROOT/'src/audio/element-clips.json'
    manifest.write_text(json.dumps(regions,indent=2)+'\n',encoding='utf8')
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:',
                    '-c:a','aac','-b:a','96k','-movflags','+faststart',str(PREVIEW)],
                   input=np.concatenate(reel).astype('<f4').tobytes(),check=True)


if __name__=='__main__':
    generate()
