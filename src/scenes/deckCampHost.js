// HOST-SPLIT (DFO-78): campDeckAt and campDeckResolve (DECK-CAMP) - split out of bootWorld's closure into their own
// home, moved verbatim. csaRuntime is a const declared later in bootWorld than this cluster's original position, so
// it is read through a getter (safe regardless of order - a getter only touches the binding when actually called,
// long after setup finishes); _loading is a let reassigned throughout bootWorld's lifetime, so it travels the same
// way. collider, _csaBuckets and csaPeers are all declared earlier and never reassigned, so they travel as stable
// references.

/**
 * @param deps {{ collider, csaBuckets, csaPeers, getCsaRuntime: () => any, getLoading: () => boolean }}
 */
export function createDeckCampHost({ collider, csaBuckets, csaPeers, getCsaRuntime, getLoading }) {
  // ═══ DECK-CAMP (systems/survival/camp.js, scenes/camps.js ride): A CAMP ON A BOAT'S DECK RIDES HER ═══════════════
  /** THE BOAT UNDER A CAMP'S SPOT - her bucket off the collider's surface probe, read down from just over the spot
   *  (the camp's ground was hers) - as `{ ref, m }`: one of mine by her number, or another player's by theirs and
   *  hers; none for a sea ship or a boat with no number. */
  const campDeckAt = (pos) => {
    const hit = collider?.surfaceHit?.([pos[0], pos[1] + 0.5, pos[2]], [0, -1, 0], 1.5);
    const boat = typeof hit?.key === 'string' && hit.key.startsWith('csaBoat:') ? csaBuckets.get(hit.key)?.boat ?? null : null;
    if (!boat?.MeshObject || !(boat.uid > 0)) return null;
    if (getCsaRuntime()?.AllBoats?.includes(boat)) return { ref: { mine: true, uid: boat.uid }, m: boat.MeshObject.worldMatrix() };
    const at = csaPeers.placeOf(boat);
    return at ? { ref: { peer: at.owner, uid: boat.uid }, m: boat.MeshObject.worldMatrix() } : null;
  };
  /** WHERE A CAMP'S BOAT IS NOW - `{ m }` (her node's world matrix) while she stands to be seen, `{ hidden }` while
   *  she is out of sight (Come Sail Away hides her past a pixel and indoors) or not known yet (a load's boats still
   *  standing: its restore pending), `{ gone }` once she is no more - mine packed, laid up or purged (the boats
   *  settled), another's no longer in her owner's word, or her owner gone from the room. */
  const campDeckResolve = (ref) => {
    const standing = (boat) => (boat.GameObject?.activeSelf && boat.MeshObject ? { m: boat.MeshObject.worldMatrix() } : { hidden: true });
    if (ref?.mine) {
      const csaRuntime = getCsaRuntime();
      const boat = csaRuntime?.AllBoats?.find((b) => b.uid === ref.uid) ?? null;
      if (boat) return standing(boat);
      return !csaRuntime || (!getLoading() && !csaRuntime.pendingRestore) ? { gone: true } : { hidden: true };
    }
    const boat = ref?.peer ? csaPeers.boatByUid(ref.peer, ref.uid) : null;
    if (boat) return standing(boat);
    return ref?.peer && csaPeers.hasBoat(ref.peer, ref.uid) ? { hidden: true } : { gone: true };
  };

  return { campDeckAt, campDeckResolve };
}
