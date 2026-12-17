"""Offline ComfyUI client. Reuse the combat graph with per-take lengths and model selection."""
import argparse
import json
import runpy
import time
import urllib.parse
import urllib.request
from pathlib import Path

workflow = runpy.run_path(str(Path(__file__).parents[1]/'combat-sfx/generate.py'))['workflow']
music = {
    'palace': 'Delicate instrumental fairy tale orchestral game soundtrack, sparkling glass celesta melody, glockenspiel glints, rippling harp arpeggios, warm legato chamber strings, magical crystal palace in a luminous garden, graceful wistful waltz, hushed dynamics, pristine stereo. BPM: 90.',
    'cliff': 'Whimsical instrumental acoustic fantasy village background music, warm clarinet melody, playful pizzicato strings, felt piano, folk guitar and tinkling bells, sunny seaside cliffside castle, carefree and cozy, gentle lilting pulse, beautifully recorded chamber ensemble. BPM: 104.',
    'flight': 'Instrumental pastoral fantasy film score for soaring above sunlit clouds and enchanted islands, uplifting lyrical solo flute melody, gliding orchestral strings, harp glissandi and celesta, gentle airy flowing six eight rhythm, tender and adventurous. BPM: 112.',
}
beds = {
    'woods': 'Quiet leafy woodland ambience, intermittent distant songbirds and subtle foliage rustling in a soft forest breeze',
    'field': 'Summer grass meadow ambience, soft breezy rustling tall grass with few grasshoppers in the distance',
    'garden': 'Serene garden ambience, tiny birds chirping over a gentle trickling fountain',
    'night': 'Quiet night outdoors, sparse gentle chirps of crickets and a very distant owl',
    'prop': 'Small vintage propeller airplane engine in steady level flight heard from the cabin, smooth constant purring drone',
    'wake': 'Foamy water rushing gently beside a small boat under sail, smooth continuous bow wash',
    'under': 'Underwater swimming pool ambience, intermittent tiny clusters of clear soft bubbles rising through deep water',
}
foley = {
    'capy':'cute baby capybara chirps softly, short round squeaking whistles',
    'pup':'happy little puppy barking twice, tiny friendly high yips',
    'kit':'a cute tiny kitten meowing sweetly',
    'chick':'baby chick peeps in a high cute voice',
    'duck':'tiny duckling quacks twice, funny nasal cartoon quack',
    'rabbit':'cute little bunny snuffles and gives a tiny chirrup',
    'pig':'happy guinea pig wheeking twice',
    'ham':'tiny hamster squeaks in quick succession',
    'hedge':'a small hedgehog sniffing quickly with cute little grunts',
    'budgie':'budgerigar whistles and chirps a cheerful short phrase',
    'purr':'soft kitten purring deeply',
    'snore':'cute small cartoon animal gently snoring, a puff of air and a whistle',
    'bite':'crunchy apple bite, short crisp crunch',
    'nibble':'tiny rabbit munching carrot, soft rhythmic chewing',
    'fur':'hand brushing through fluffy soft fur',
    'paws':'tiny dog paws pattering rapidly across a wood floor',
    'sniff':'small puppy sniffing three times',
    'stretch':'a tiny cartoon creature giving a soft sleepy yawn',
    'flap':'duck taking off, fluttering wings flapping',
    'finch':'small finch chirping a clear short melody',
    'coo':'dove cooing softly',
    'grass':'gentle footsteps on soft grass',
    'grit':'crunchy footstep on dry gravel',
    'wood':'one footstep on a hollow wooden plank',
    'soil':'garden shovel digging into loose dirt',
    'seed':'small handful of dry seeds trickling into a bowl',
    'water':'watering can shower spraying water on leaves',
    'bush':'rustling leaves swish and snap',
    'pluck':'pulling a cork, soft round plop',
    'flame':'a little burst of fire flaring up with a gentle whoosh',
    'cast':'fishing rod whipping forward, fishing line whizzing out',
    'plop':'a fishing bobber lands on water with a plop and little splash',
    'reel':'fishing reel ratchet clicking quickly',
    'fish':'fish thrashing in water with a short wet splash',
    'chop':'kitchen knife chopping vegetables on a wooden cutting board',
    'fry':'food sizzling in a hot frying pan',
    'boil':'bubbling soup boiling in a kitchen pot',
    'dish':'ceramic bowls clink together gently',
    'tool':'small wooden mallet taps a wooden peg twice',
    'brick':'two solid stone blocks clunk together',
    'slide':'small wooden drawer slides shut',
    'click':'brass mechanical latch clicks into place',
    'camera':'mechanical film camera shutter click',
    'paper':'a thick paper page turning with a swish',
    'bell':'delicate silver sleigh bell jingle',
    'coin':'gold coin bouncing and spinning on wood',
    'creak':'wooden ship hull gently creaking',
    'rope':'canvas sail snaps and flaps in wind',
    'cannon':'single old pirate ship cannon firing, dramatic deep boom',
    'hit':'wooden planks breaking apart with a heavy crash',
    'splash':'big splash as a rock falls in a lake',
    'start':'propeller plane engine sputters to life',
    'zoom':'fast propeller airplane flyby whoosh',
    'air':'smooth short airy swoosh',
    'umbrella':'umbrella popping open, canvas flapping',
    'sticky':'sticky suction cup popping off',
    'magic':'sparkling magical fairy dust cascading, ethereal chimes',
    'portal':'magical portal opening with a resonant reverse whoosh',
    'star':'futuristic spaceship jumps into hyperspace with a bright sweeping whoosh',
    'football':'powerful soccer ball kick with a leather thwack',
    'basketball':'single basketball bounce on a wooden court',
    'tennis':'single crisp tennis ball struck by a racket',
    'badminton':'badminton shuttlecock struck by racket with a bright snappy smack',
    'rim':'basketball hits a metal rim with a short clang',
    'net':'basketball swishes through net',
    'whistle':'short cheerful whistle for the start of a sports game',
    'cheer':'small happy crowd applauds briefly',
    'pop':'bubble pops with a playful cartoon boing',
    'glass':'tiny crystal beads hitting each other and tinkling',
    'zap':'quick sparkling electrical zap',
    'shatter':'glass bottle breaking, scattering shards',
    'harp':'a single warm concert harp string plucked with a sustained ringing tone',
    'celesta':'a single delicate music box note with a long sweet decay',
}
if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('cache', type=Path)
    ap.add_argument('--port',type=int,default=18284)
    ap.add_argument('--only',nargs='*')
    a = ap.parse_args()
    a.cache.mkdir(parents=True,exist_ok=True)

    def request(path, data=None):
        with urllib.request.urlopen('http://127.0.0.1:'+str(a.port)+path, data, timeout=120) as r:
            return r.read()

    jobs = [(k,v,2) for k,v in foley.items()] + [(k,v,16) for k,v in beds.items()]
    jobs += [(k,v,112) for k,v in music.items()] + [(k+'B',v,112) for k,v in music.items()]
    for i,(key,prompt,seconds) in enumerate(jobs):
        path = a.cache/(key+'.flac')
        if path.exists() or (a.only and key not in a.only):
            continue
        graph = workflow('',73120+91*i,key)
        if seconds>2:
            graph['1']['inputs']['ckpt_name']='stable_audio_3_medium.safetensors'
        if seconds==2:
            prompt+=', isolated dry close-up sound effect.'
        graph['3']['inputs']['text']=prompt+' Length: '+str(seconds)+' seconds'
        graph['5']['inputs']['seconds']=seconds
        graph['8']['inputs']['filename_prefix']='fairy/'+key
        uid=json.loads(request('/prompt',json.dumps(dict(prompt=graph)).encode()))['prompt_id']
        for _ in range(1800):
            time.sleep(.32)
            history=json.loads(request('/history/'+uid))
            if uid in history:
                break
        job=history[uid]
        if not job['status']['completed']:
            print(key,job['status']['messages'][-1][1].get('exception_message'),flush=True)
            continue
        info=job['outputs']['8']['audio'][0]
        path.write_bytes(request('/view?'+urllib.parse.urlencode(info)))
        print(key,path.stat().st_size,flush=True)
