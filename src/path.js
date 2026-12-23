// What happens along the way, as you see and hear it. The host decides (beat.js). Each part has a file of its own.
import { make as beasts } from './beasts.js'; import { make as scenes } from './scenes.js'; import { make as trials } from './trials.js';
/** api: { audio, me, scene, cam, say(text, seconds), ask(kind, data), after(seconds, fn), flicker(seconds), shock(k): a jolt in the camera, others, state(): { snap, lay, world, playing, id, rush, white, name(id) } } */
export function makePath(api) {
  const parts = [beasts(api), scenes(api), trials(api)];
  return {
    parts,
    build(world, lay) { for (const p of parts) p.build?.(world, lay); },                                  // the forest has just been made. Whatever will be needed is put in world.scene now, hidden, so that nothing stutters later
    on(k, d) { let hit = false; for (const p of parts) if (p.on?.(k, d)) hit = true; return hit; },       // events from the host
    tick(dt, T, lit) { for (const p of parts) p.tick?.(dt, T, lit); },                                    // every frame. lit: the other lights nearby, add to it if something shines
    target(seen) { for (const p of parts) { const t = p.target?.(seen); if (t) return t; } return null; }, // what E does here: [kind, data, text]
    step(run, crouch) { for (const p of parts) p.step?.(run, crouch); },                                  // your own foot came down
    get hush() { return Math.max(0, ...parts.map(p => p.hush || 0)); },                                   // 0 to 1: how quiet the forest goes
  };
}
