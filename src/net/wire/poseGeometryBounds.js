// @ts-check
// DFO-77 (WIRE-SPLIT): moved out of src/net/wire.js verbatim - a pose's strike/cast/pixel/timestamp bounds,
// a leaf with no dependency on any other wire schema/validator. wire.js imports and re-exports this file,
// so every existing import path and name is unchanged.

/** A swing's kind on the wire: DFU's WeaponStates order (combat/fpsWeapon.js STATE_INDEX), the pose's `as` an index into it (MAC7 #1). */
export const POSE_STRIKES = Object.freeze(['Idle', 'StrikeDown', 'StrikeDownLeft', 'StrikeLeft', 'StrikeRight', 'StrikeDownRight', 'StrikeUp']);
/** A cast's range on the wire: DFU's TargetTypes order (systems/spellcast.js TARGET_TYPES), the pose's `cr` an index into it (MAC7 #2). */
export const POSE_CAST_RANGES = 5;
/** SPELLFX1: a cast's element on the wire - the classic element index (fire, frost, poison, shock, magic), the pose's `ce`. */
export const POSE_CAST_ELEMENTS = 5;
/** World units per map pixel in the frame the streaming world's poses
 *  travel in: MapsFile's (world/streamingWorld.js NATIVE_PIXEL). */
export const PIXEL_UNITS = 32768;
/** TV-BEYOND (2026-10-09, the field: "if i bug the game outside of the bay i can become invisible to everyone and
 *  everyone becomes invisible to me" - "i relogged and im still invisible"): THE WORLD'S EDGE ON THE WIRE. TAMRIEL2
 *  streams the land past the Bay (world/tamriel/tamrielFrame.js: the continent's 6000 x 3750 frame, the Bay's corner 862 x 975
 *  into it at the authored fit, 16-21 pixels a picture unit as TAMRIEL3 reads the picture), and the wire's laws held
 *  the Bay: a pose past 1024 pixels refused (the relay closed the socket - every peer gone, and a relog stood there
 *  again), a cell west or north of the Bay no cell (a room no one's halo reached, and none reached out of it), a
 *  traveller's mark and a party pose west or north of it never sent. A map pixel the wire carries lies within
 *  WORLD_PIXEL_BOUND of the Bay's corner, either way, on both axes - every fit's frame inside it. A fixed bound: the
 *  fit is read off the player's own picture, and the relay knows no picture. */
export const WORLD_PIXEL_BOUND = 8192;
/** TV-BEYOND: a map pixel of the world - a whole number within WORLD_PIXEL_BOUND, either side of the Bay's corner. */
export const worldPixelOk = (v) => Number.isInteger(v) && Math.abs(v) < WORLD_PIXEL_BOUND;
/** AUDIT TESA II Z2 (bible/03-World/World-Wide.md, "Folded into TESA"): THE WORLD-WIDE RELAY - the first relay that reads
 *  the world past the Bay on the wire: a gate's lanes (GATE_LANES_RELAY_MIN), a province's channels
 *  (PROVINCE_REGIONS_RELAY_MIN), a hall of Cyrodiil's (WDUN_WORLD_RELAY_MIN) and a spawn grant's world pixel
 *  (net/grantLaw.js GRANT_WORLD_RELAY_MIN). They shipped in one relay, so they are ONE number, and it moves with that
 *  relay's row when a merge renumbers it: test/net/audittesa2z_worldwide.test.js holds it to the row of
 *  test/net/relayversion.test.js that names WORLD-WIDE, and refuses the row below it at every gate. Four literals at 256
 *  outlived the merge that took the relay to world260, and passed main's world256-world259 - none of which reads a
 *  pixel past the Bay. */
export const WORLD_WIDE_RELAY_MIN = 276;   // world276 (the eighth merge of main into #1184, 2026-10-28: past main's world275, SD-PARTY, already live); world275 (the seventh merge of main into #1184, 2026-10-28: past main's world274, LADDER-CUT); world274 (the fourth merge of main into #1184, 2026-10-27: past main's world272 and world273); world272 (the third merge of main into #1184, 2026-10-27: past MASTER-THREE's world271, main's); world271 (the second merge of main into #1184, 2026-10-27: past CHAT-POST's world270, main's); world270 (the merge of main into TESA, 2026-10-27: #1184's world269 folded into its world270 past BOW-TOPS's world269, main's); the merge of main past THE FOLD's world260 to NIRNROOT-SAGE's world268 (none reads a pixel past the Bay): the release's own number
/** AUDIT TESA II Z2: does relay `v` ('world<N>') read the world past the Bay - the one test the four gates ask. */
export const relaySupportsWorldWide = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= WORLD_WIDE_RELAY_MIN; };
/** The world's pixels in the pose's units: a pose's x and z lie within this, either way (AUDIT ONLINE B2/E2: the first
 *  bound, 1e7, refused most of the Bay - the classic start included - and the relay closed every mover; TV-BEYOND: the
 *  second, 1024 pixels, refused the land past the Bay the same way). */
export const POSE_BOUND = WORLD_PIXEL_BOUND * PIXEL_UNITS;
/** A pose's height bound, the scene's own units. */
export const POSE_Y_BOUND = 1e5;
/** SCALE2b (2026-10-04, NET-SMOOTH's second half - Mac: "I definitely want to do all these changes in full"): A POSE'S
 *  SEND TIME, `ts` - the sender's wall clock in ms when it said the pose, modulo POSE_TS_MOD (4.6 hours), never less
 *  than one past the last it said (net/online.js `_stampTs`). One field does two jobs a receiver could only guess at:
 *  it ORDERS the copies one pose sends down the cell's socket and every halo's (the newest wins whichever room brings
 *  it, an older copy moves nothing), and it SPACES a peer's waypoints by the time the sender really kept between them
 *  rather than the time the network delivered them. Wall clock, so it runs on across a reload (a new page's poses are
 *  never older than the last page's). OMITTED by a client before it (validLook's `class` law), and a receiver reads
 *  its absence as it always did. */
export const POSE_TS_MOD = 2 ** 24;
/** SCALE2b: `a - b` for two pose times, wrapped into (-POSE_TS_MOD / 2, POSE_TS_MOD / 2] - positive when `a` is newer. */
export const poseTsDiff = (a, b) => { const d = ((((a - b) % POSE_TS_MOD) + POSE_TS_MOD) % POSE_TS_MOD); return d > POSE_TS_MOD / 2 ? d - POSE_TS_MOD : d; };
