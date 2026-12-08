import zona0a from '@/assets/scenes/zona-0a.webp';
import zona1a from '@/assets/scenes/zona-1a.webp';
import zona1b from '@/assets/scenes/zona-1b.webp';
import zona1c from '@/assets/scenes/zona-1c.webp';
import zona1d from '@/assets/scenes/zona-1d.webp';
import { mundo1 } from '@/content/registry';

/* Escenarios WebP por sector (Capa 3). La interfaz HUD sigue
   siendo vector/CSS; estas imágenes solo ambientan el fondo. */
export const ZONE_SCENES: Record<string, string> = {
  'zona-0a': zona0a,
  'zona-1a': zona1a,
  'zona-1b': zona1b,
  'zona-1c': zona1c,
  'zona-1d': zona1d,
};

export function sceneForZone(zoneId: string): string | undefined {
  return ZONE_SCENES[zoneId];
}

export function sceneForMission(missionId: string): string | undefined {
  for (const zone of mundo1.zones) {
    if (zone.missions.some((m) => m.id === missionId)) {
      return ZONE_SCENES[zone.id];
    }
  }
  return undefined;
}
