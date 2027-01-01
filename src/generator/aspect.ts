// Video format: vertical 9:16 (default) or horizontal 16:9.
export type Aspect = '9:16' | '16:9';

export const ASPECTS: Aspect[] = ['9:16', '16:9'];

export function normalizeAspect(value: unknown): Aspect {
  return value === '16:9' ? '16:9' : '9:16';
}

export function isLandscape(aspect: Aspect): boolean {
  return aspect === '16:9';
}

// Pixel size of the encoded video file.
export function videoSize(aspect: Aspect): { w: number; h: number } {
  return aspect === '16:9' ? { w: 1280, h: 720 } : { w: 720, h: 1280 };
}
