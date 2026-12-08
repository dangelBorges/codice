/**
 * Capas de ambiente del HUD: retícula técnica, viñeta y scanlines.
 * Puramente visuales (pointer-events: none). Sin lógica.
 */
export function BackgroundFX() {
  return (
    <>
      <div className="bg-grid" aria-hidden="true" />
      <div className="bg-vignette" aria-hidden="true" />
      <div className="bg-scanlines" aria-hidden="true" />
    </>
  );
}
