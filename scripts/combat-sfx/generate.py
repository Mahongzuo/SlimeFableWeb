"""Generate isolated Foley layers via a local ComfyUI server. Keep raw assets outside the game."""
import argparse
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

PROMPTS = {
    'splash': 'A single sharp splash of water, crisp slap followed by a spray of tiny droplets scattering and falling',
    'swing': 'Fast sword swing whoosh, clean blade slicing air with a sharp swish and a soft low puff',
    'flame': 'A ball of fire ignites with a sudden explosive whoosh, roaring orange flames and crackling cinders',
    'arc': 'Short high voltage electric arc discharge, a sharp zap snaps into sizzling irregular electric sparks',
    'void': 'Supernatural shadow magic, a ghostly hollow reverse whoosh sucked into a deep resonant implosion, dark magical energy',
    'rock': 'Huge stone smashing into a rock wall, crunchy cracking impact and small rocks scattering over rubble',
    'bubble': 'A big round water bubble pops with a resonant bloop, followed by small underwater bubbles bubbling upwards',
    'wave': 'Powerful ocean wave crashing over a rock, sudden low thump and rushing foamy surf receding',
    'jet': 'High pressure water jet shooting past with a fast swishing wet splash',
    'chime': 'An enchanted crystal bell struck once, delicate clear glistening chime ringing out, ethereal high harmonics',
    'ice': 'A thick sheet of ice suddenly cracks, then fractures into many tiny tinkling glassy pieces',
    'gust': 'A gust of wind whistles past in a sudden airy whoosh, scattering dry leaves',
    'blade': 'A thin metal blade slices fast through the air, a sharp whipping swish and a light metallic ring',
    'twister': 'A swirling tornado passes rapidly with a howling hollow gust, gusty wind rising and fading',
    'lash': 'A single heavy bamboo staff swing whooshing past with a tight whipping snap',
    'burn': 'A sudden blast of fire from a flamethrower, forceful hiss and fierce roaring combustion',
    'ember': 'Dry wood in a hot fire, crisp crackling, sparks and little pops',
    'boom': 'A large fiery explosion, powerful sharp attack and deep rolling boom with a short debris tail',
    'spark': 'A burst of tiny bright sparks crackling from an electrical short circuit, sharp and dry',
    'bolt': 'Lightning strikes very close, sharp thunder crack with a powerful low rumbling decay',
    'charge': 'An electric energy weapon charges with a rising whine then fires a short buzzing electric blast',
    'warp': 'An otherworldly portal opens with a resonant deep whoosh, eerie shimmering echoes fading away',
    'rift': 'A large pane of glass shatters violently with a sharp crunch and glittering shards scattering',
    'pull': 'A deep reversed cinematic impact swelling rapidly to an abrupt stop, suction sound effect',
    'split': 'Giant boulder splits in two with a deep cracking crunch, gritty gravel falling',
    'steel': 'A long steel sword unsheathed quickly, clean bright metallic shing ringing away',
    'punch': 'Powerful punch impact, sharp leathery smack with a short deep thud, dry martial arts foley',
    'slam': 'Heavy wooden beam slams down with a deep punchy cinematic thump',
    'air': 'A clean short fast airy whoosh, smooth swoosh transition, close pass by',
    'drop': 'Single big water drop plops into a pool, clear pitched liquid drip resonance',
    'harp': 'A single warm concert harp string plucked, sustained pure middle register note with a delicate resonant decay',
    'bell': 'Large bronze temple bell struck once, deep warm resonant metal ringing in the distance',
    'bloom': 'Magical fairy dust sparkles cascading, delicate shimmering tiny wind chimes with a soft airy decay',
    'leaves': 'Sudden rustling leaves on a leafy branch swishing past, light and soft',
    'crystal': 'Ice cubes tinkling in a glass, clear high sparkling crystalline clinks',
}


def workflow(prompt, seed, name):
    def node(kind, **inputs):
        return dict(class_type=kind, inputs=inputs)
    return {
        '1': node('CheckpointLoaderSimple', ckpt_name='stable_audio_3_small_sfx.safetensors'),
        '2': node('CLIPLoader', clip_name='t5gemma_b_b_ul2.safetensors', type='stable_audio'),
        '3': node('CLIPTextEncode', clip=['2', 0], text=prompt + ', isolated close-up sound effect. Length: 2 seconds'),
        '4': node('CLIPTextEncode', clip=['2', 0], text=''),
        '5': node('EmptyLatentAudio', seconds=2.0, batch_size=1),
        '6': node('KSampler', model=['1', 0], seed=seed, steps=8, cfg=1.0, sampler_name='lcm',
                  scheduler='simple', positive=['3', 0], negative=['4', 0], latent_image=['5', 0], denoise=1.0),
        '7': node('VAEDecodeAudio', samples=['6', 0], vae=['1', 2]),
        '8': node('SaveAudio', audio=['7', 0], filename_prefix='combat/' + name),
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('cache', type=Path)
    parser.add_argument('--port', type=int, default=18283)
    args = parser.parse_args()
    args.cache.mkdir(exist_ok=True, parents=True)

    def request(path, data=None):
        with urllib.request.urlopen('http://127.0.0.1:' + str(args.port) + path, data, timeout=90) as response:
            return response.read()

    for take in range(3):
        for i, (key, prompt) in enumerate(PROMPTS.items()):
            name = key + str(take)
            path = args.cache / (name + '.flac')
            if path.exists():
                continue
            graph = workflow(prompt, 46120 + 100 * take + i, name)
            uid = json.loads(request('/prompt', json.dumps(dict(prompt=graph)).encode()))['prompt_id']
            for _ in range(600):
                time.sleep(.3)
                history = json.loads(request('/history/' + uid))
                if uid in history:
                    break
            job = history[uid]
            if not job['status']['completed']:
                raise RuntimeError(job['status']['messages'][-1][1].get('exception_message'))
            file = job['outputs']['8']['audio'][0]
            path.write_bytes(request('/view?' + urllib.parse.urlencode(file)))
            print(name, path.stat().st_size, flush=True)
