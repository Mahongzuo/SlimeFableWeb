"""Local Stable Audio 3 Medium. Each scene has a distinct instrumental palette."""
import json,runpy,sys,time,urllib.request,urllib.parse
from pathlib import Path
workflow=runpy.run_path(str(Path(__file__).parents[1]/'combat-sfx/generate.py'))['workflow']
styles={
'meadow':'pastoral meadow at dew harbour, gentle Celtic flute melody over warm guitar and pizzicato strings',
'orchard':'sunlit flower garden, soft clarinet counterpoint and lilting marimba with piano',
'jade':'Chinese ink landscape, guzheng arpeggios and intimate xiao bamboo flute',
'mist':'mountain temple at dawn, Chinese guqin harmonics and bowed strings over distant bells',
'reef':'underwater Atlantis, flowing dreamy glass harmonica, slow harp ripples and breathy flutes',
'lagoon':'submerged towers, glistening vibraphone arpeggios through soft orchestral waves and choir-like synthesizer',
'harbor':'playful maritime port, concertina, plucked bass and soft penny whistle jig',
'canal':'canals of an ancient merchant city, pipa, dulcimer, light bamboo percussion and plucked bass',
'prism':'crystal palace, lyrical celesta and string quartet with ethereal glass chimes',
'aurora':'glittering frozen starlight, delicate music box, sustained viola and cascading harp',
'cliff':'storybook seaside castle, bassoon and oboe in waltz time over plucked chamber strings',
'terrace':'vacation on a sea cliff, classical guitar, bright piano, sweet gentle flute',
'glide':'flying among clouds, soaring legato orchestral strings and flute over a harp ostinato',
'zephyr':'breezy afternoon in the sky, lyrical oboe over rolling piano and French horn',
'sail':'sailing on quiet seas, wooden flute, fiddle and lilting acoustic guitar',
'abyss':'deep sea ambient, glassy muted underwater pulses, spacious warm evolving pads and slow bells',
'orbit':'weightless starship journey, analogue arpeggios, shimmering piano and warm strings',
'nova':'far galaxies, spacious soft ambient synths, intimate felt piano, twinkling celesta',
'magma':'volcanic planet, deep cello ostinato, subdued frame drum, mysterious low horn and flute',
'crater':'ancient rocky canyon, earthy handpan, plucked bass strings and expansive orchestral pads',
'frost':'icy mountain ranges, sparse piano, airy silver bells and soft Nordic strings',
'lotus':'spring lake in Jiangnan, Chinese dizi, gently plucked ruan, yangqin and warm strings',
'capital':'imperial courtyards in Beijing, expressive erhu melody, stately pipa and light Chinese drum',
'lantern':'southern Chinese lantern festival, Cantonese gaohu, yangqin and lively bamboo flute',
'river':'Sichuan mountain river, flowing bamboo flute, low Chinese zither and woodblock',
'bund':'old Shanghai riverside, elegant Chinese erhu and muted jazz trumpet with piano trio',
'neon':'modern skyline at night, mellow electric piano, clean electric guitar and laid back synth bass',
'coast':'sunny beach town, relaxed surf guitar and soft marimba over brushed drums',
'swing':'American city promenade, lyrical jazz piano trio, walking bass, gentle brushes and saxophone',
'prairie':'North American prairie, fingerpicked acoustic folk guitar, mandolin and harmonica',
'bayou':'New Orleans street, soft second line rhythm, clarinet and muted trumpet',
'japan':'Japanese garden, koto glissandi, airy shakuhachi and soft taiko',
'kyoto':'Japanese springtime, mellow shamisen and lyrical shinobue flute over quiet strings',
'egypt':'Egyptian Nile evening, ney melody with qanun and steady gentle riq',
'dunes':'Arabian desert oasis, warm oud melody, qanun and light darbuka',
'morocco':'Moroccan riad, intricate oud, guembri bass and light hand percussion',
'turkey':'Bosphorus, Turkish saz plucking, ney flute and delicate bendir',
'iceland':'Icelandic glaciers, delicate minimalist felt piano, bowed strings and shimmering pads',
'norway':'Norwegian fjord, lyrical hardanger fiddle and soft plucked strings',
'brazil':'Brazilian bossa nova, nylon guitar, soft pandeiro and mellow jazz flute',
'india':'Indian garden, expressive bansuri, gentle sitar, tanpura drone and soft tabla',
'monsoon':'Himalayan sunrise, santoor, flowing bamboo flute and quiet hand drum',
'australia':'Australian open coast, breezy acoustic guitar, gentle rhythmic wooden percussion and flute',
'kenya':'East African grasslands, lilting nyatiti, soft marimba and hand percussion',
'savanna':'sunrise on the savanna, mellow thumb piano, plucked lyre and gentle shakers',
'france':'Paris cafe, musette accordion waltz, acoustic guitar and warm upright bass',
'italy':'Italian piazza, delicate mandolin serenade and classical guitar with mellow strings',
'peru':'Andean highlands, quena and panpipes, charango strums and soft bombo',
'switzerland':'Alpine meadows, gentle accordion, clarinet and distant mellow horn',
'greece':'Greek island, lilting bouzouki over acoustic guitar and light hand percussion',
'mexico':'Mexican courtyard serenade, vihuela, sweet violin and warm muted trumpet',
'britain':'English countryside, chamber strings, lyrical woodwind and delicate piano',
'spain':'Spanish plaza, nylon string guitar and restrained flamenco rhythm with soft palmas',
'thai':'Thai riverside, gentle ranat wooden xylophone, airy khlui flute and delicate gong',
'bali':'Indonesian island, flowing Balinese gamelan metallophones and soft suling flute',
'palms':'tropical islands, warm bamboo xylophone and wooden flute over gentle island percussion',
'library':'fairytale book adventure, gentle piano ostinato and graceful strings',
'play':'playful puzzle game, bouncy marimba melody, bass clarinet and soft plucked strings',
'chase':'nimble adventure battle, light orchestral ostinato, low drums and staccato violins',
'storm':'heroic fantasy battle, cinematic brass, energetic strings and deep percussion',
}
def req(path,data=None):
    with urllib.request.urlopen('http://127.0.0.1:8196/'+path,json.dumps(data).encode() if data else None,timeout=110) as r:return r.read()
if __name__=='__main__':
    folder=Path(sys.argv[1]);folder.mkdir(exist_ok=True,parents=True)
    for i,(key,style) in enumerate(styles.items()):
        path=folder/(key+'.flac')
        if path.exists():continue
        for retry in range(3):
            graph=workflow('',674312+i+retry*500,key)
            graph['1']['inputs']['ckpt_name']='stable_audio_3_medium.safetensors'
            graph['3']['inputs']['text']=f'Instrumental fantasy exploration video game soundtrack, {style}. Beautiful gently developing melodies, tender dynamics, warm spacious stereo studio recording, instrumental only. Length: 76 seconds'
            graph['5']['inputs']['seconds']=76
            graph['8']['inputs']['filename_prefix']='scores/'+key
            uid=json.loads(req('prompt',{'prompt':graph}))['prompt_id']
            for _ in range(1500):
                time.sleep(.4)
                job=json.loads(req('history/'+uid)).get(uid)
                if job:break
            if not job or not job['status']['completed']:raise RuntimeError(str(job)[-600:])
            data=req('view?'+urllib.parse.urlencode(job['outputs']['8']['audio'][0]))
            if len(data)>1500000:
                path.write_bytes(data); print(key,len(data),flush=True);break
        else:raise RuntimeError(key)
