import type {HomeRenderParams} from './params';

/**
 * Calibrated physical rendering parameters written by scripts/calibrate-home.py.
 * Fitted via OKLCH ROI least-squares optimization across daylight, sunset, harbor & mist views.
 */
export const CALIBRATED_PARAMS: Partial<HomeRenderParams> = {
  rayleighScale: 1.64,
  mieScale: 0.40,
  mieAnisotropy: 0.78,
  ozoneScale: 1.36,
  sunIlluminance: 6.4,
  skyLuminanceScale: 0.72,
  envIntensity: 1.02,
  hemiIntensity: 0.64,
  sunBounceIntensity: 0.36,
  oceanAbsorbR: 0.40,
  oceanAbsorbG: 0.058,
  oceanAbsorbB: 0.018,
  oceanScatterIntensity: 1.50,
  oceanChoppiness: 1.05,
  oceanFoamStrength: 0.72,
  oceanGlintStrength: 1.85,
  cloudCoverageBias: 0.14,
  cloudDensity: 1.05,
  cloudSilverLining: 1.38,
  fogDensityScale: 0.22,
  fogHeightFalloff: 0.06,
  fogInscatterStrength: 0.24,
  gtaoRadius: 1.15,
  gtaoIntensity: 0.5,
  exposureTarget: 0.26,
  exposureBias: 0.12,
  localShadowBoost: 0.28,
  localHighlightCompress: 0.22,
  // vibrant Ghibli watercolor grade while keeping highlights crisp for sun and foam
  saturation: 1.10,
  grassAlbedoScale: 0.98,
  grassSssStrength: 1.02,
  watercolorGrade: 0.92,
  inkStrength: 0.68,
  painterlyStrength: 0.68,
  paperGrainStrength: 0.46,
};
