// @ts-check
// DFO-77 (WIRE-SPLIT): moved out of src/net/wire.js verbatim - a look's equip-slot/glow shape, a leaf whose
// only outside dependency (SIEGE_HAND_SLOTS) wire.js already imported from net/siege/siegeRef.js before this
// file existed in the bundle graph, so that file's own position in the relay's import graph is unchanged.
import { SIEGE_HAND_SLOTS } from '../siege/siegeRef.js';

/** The most equipped items a look may carry (DFU's equip table has 27 slots). */
export const MAX_LOOK_ITEMS = 27;
/** The fields of an equipped item the doll art reads - all a look carries per item. */
export const LOOK_ITEM_FIELDS = Object.freeze(['templateIndex', 'group', 'material', 'dye', 'variant', 'equipSlot']);
/** The item groups the doll art knows; anything else draws nothing and is dropped. */
export const LOOK_GROUPS = Object.freeze(['MensClothing', 'WomensClothing', 'Armor', 'Weapons', 'Jewellery']);
/** WEAPON-GLOW1 (bible/05-Combat/Weapon-Glow.md): a held weapon's glow on the look - its look and level, `fire2`,
 *  `arcane2` (systems/weaponGlow.js glowWord) - so a peer's Morrowind body draws the weapon as its owner sees it: the
 *  affixes that decide it never travel. A weapon's alone, OMITTED when none (`class`'s law: an item without it keeps
 *  the bytes it always had); anything else is dropped, never the item. */
export const LOOK_GLOW_RE = /^(?:(?:fire|frost|shock)[123]|arcane2|brand2|edge2|gilded2)$/;   // AUDIT WEAPON-GLOW NET-4: the words a client can say (thirteen) - the arcane look has one strength; ARMORY: and the Aura Armory's two weapon pieces, one each; GILDED-GLOW: and the Gilded rung's crimson, one
/** AUDIT WEAPON-GLOW NET-4: the slots a glowing weapon is said in - the hands (the equip table's RightHand and LeftHand,
 *  the siege referee's own pair); a weapon anywhere else is in no hand. */
export const LOOK_GLOW_SLOTS = SIEGE_HAND_SLOTS;
/** Whether an item as the look carries it may say a glow - a weapon, in a hand, its word one LOOK_GLOW_RE takes. */
export const lookGlowOk = (it) => it?.group === 'Weapons' && LOOK_GLOW_SLOTS.includes(it.equipSlot) && typeof it.glow === 'string' && LOOK_GLOW_RE.test(it.glow);
/** AUDIT MW-NPC II K2: a foe record's worn kit (`lw`) - a piece a slot of the equip table's 27 at most. */
export const WORN_PIECES_MAX = 27;
/** A display name's bounds. */
export const NAME_MAX = 24;
