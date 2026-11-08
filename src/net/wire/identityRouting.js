// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 8): moved out of src/net/wire.js verbatim - the two small
// identity-routing projections used by cell hits and `who` frames. ID_RE comes from the
// checkpoint-7 identityPatterns.js leaf, so this module has no dependency on the wire facade.
// wire.js explicitly re-exports both names to preserve its public contract.
import { ID_RE } from './identityPatterns.js';

/** WORLD6b: the owner a cell's hit is for - the frame's `to`, a peer id; null when the frame names none.
 *  AUDIT WORLD6b A5: an id is what the wire's own law says an id is (ID_RE) - a `to` no socket could ever carry
 *  named nobody yet bought a funnel token. */
export const hitOwnerOf = (data) => (data && typeof data.to === 'string' && ID_RE.test(data.to) ? data.to : null);

/** WORLD6b-iii(e): a stranger asked for by name (`who`, an id the wire's law admits); null when the frame names none. */
export const whoIdOf = (m) => (m && typeof m.id === 'string' && ID_RE.test(m.id) ? m.id : null);
