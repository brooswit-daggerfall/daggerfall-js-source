// HOST-SPLIT (DFO-78): navalNearPort and navalPortPx (CAPT-WATERS, systems/naval/navalDirector.js watersOf) - split
// out of bootWorld's closure into their own home, moved verbatim. mapDict, worldPorts, csaIsPortTown and
// playerTravelPixel are all declared earlier in bootWorld and never reassigned, so they travel as stable references
// (playerTravelPixel is a hoisted function declaration there, so it is already safe to call before its own textual
// position - the same safety carries over to passing it here as a plain value). _navalPortAt, _navalPorts and
// _navalPortPxAt are this cluster's own cached state, used nowhere else in bootWorld, so they travel as local state
// inside this factory.
import { getPixelFromPixelID } from '../formats/mapsFile.js';
import { PORT_LOCATION_IDS } from '../systems/travel/travelPorts.js';

/**
 * @param deps {{ mapDict, worldPorts, csaIsPortTown, playerTravelPixel: () => any }}
 */
export function createNavalPortRangeHost({ mapDict, worldPorts, csaIsPortTown, playerTravelPixel }) {
  /** A port town within a pixel of the player (the merchantmen's and the navies' water, navalDirector.js PORT_WEIGHTS). */
  let _navalPortAt = null;   // { key, near } - the answer for the pixel it was asked at
  const navalNearPort = () => {
    const p = playerTravelPixel();
    const key = `${p.x},${p.y}`;
    if (_navalPortAt?.key !== key) {
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1 && !near; dx++) near = csaIsPortTown(p.x + dx, p.y + dy);
      _navalPortAt = { key, near };
    }
    return _navalPortAt.near;
  };
  /** How far the player's pixel lies from the nearest port of the map (Travel Options' ports - travelPorts.js), in map
   *  pixels, Chebyshev - asked once a pixel, the ports' pixels found once; null before the map's directory stands. */
  let _navalPorts = null, _navalPortPxAt = null;
  const navalPortPx = () => {
    if (!mapDict) return null;
    const p = playerTravelPixel(), key = `${p.x},${p.y}`;
    if (_navalPortPxAt?.key === key) return _navalPortPxAt.d;
    _navalPorts ??= [...new Set(PORT_LOCATION_IDS)].map((id) => mapDict.get(id & 0x000fffff)).filter(Boolean).map((s) => getPixelFromPixelID(s.id));
    let d = Infinity;
    for (const q of _navalPorts) d = Math.min(d, Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)));
    d = Math.min(d, worldPorts.nearestPx(p.x, p.y) ?? Infinity);   // and the world's own ports past the Bay, registered
    _navalPortPxAt = { key, d: Number.isFinite(d) ? d : null };
    return _navalPortPxAt.d;
  };

  return { navalNearPort, navalPortPx };
}
