"""Generate a repeatable 1.4 m stone finish. RGB = mineral tone, roughness, relief."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

rng = np.random.default_rng(4319)
def field(sigma):
    noise = gaussian_filter(rng.normal(size=(512, 512)), sigma, mode='wrap')
    return noise / noise.std()

bedding, fracture, grains, flecks = (field(s) for s in (21, 6, 1.7, .62))
veins = np.exp(-((bedding + .35 * fracture) / .16)**2)
pits = np.clip((-grains - 1.3) * .9, 0, 1)
tone = .51 + .12*bedding + .071*fracture + .065*grains + .029*flecks + .086*veins - .08*pits
rough = .60 + .07*fracture + .055*grains - .20*veins + .16*pits
height = .51 + .085*bedding + .094*fracture + .062*grains + .023*flecks - .14*pits + .025*veins
pixels = np.rint(np.clip(np.stack([tone, rough, height], axis=-1), 0, 1)*255).astype(np.uint8)
Image.fromarray(pixels).save(Path(__file__).resolve().parents[1] / 'public/textures/stone-grain.png', optimize=True)
