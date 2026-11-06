// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 2): moved out of src/net/wire.js verbatim - the relay's close codes and
// halo-of query shape, a leaf with no dependency on any other wire schema/validator. wire.js imports and
// re-exports this file, so every existing import path and name is unchanged.

/** The relay's close codes with a meaning of their own. */
export const CLOSE_REPLACED = 4000;   // another socket said hello with this id and its secret
export const CLOSE_POLICY = 1008;     // a frame the relay refused; it said why in an error frame first
export const CLOSE_BUSY = 1013;       // the room is full or its hello gate is shut: try again later
/** COST-2 (net/cellTree.js): A HALO IN MY OWN ROOM. The Worker maps a page's cell to the node that holds it, and a halo
 *  whose node is the node of the room the page stands in (`?of=`, HALO_OF_PARAM) is that same object - its sockets are
 *  already heard. The Worker answers such a halo with a socket closed with this code (a browser sees no HTTP status on a
 *  refused upgrade), and the page asks that halo again only after HALO_WAIT_MS, counting no drop (online.js). */
export const CLOSE_SAME_ROOM = 4002;
/** COST-2 part two (net/cellTree.js): THE TREE MOVED. A node split or merged has handed its rows to the nodes that hold its
 *  cells now and closes every socket with this code; the page joins its cell again at once (a short jittered wait, no
 *  drop weighed, no backoff - online.js), and the Worker sends it to the node that holds the cell now. */
export const CLOSE_REPARTITION = 4003;
/** COST-2: the query parameter a halo's socket names the rooms its page holds with - its own room first, then its other
 *  halos, `;` between (a cell's key has a comma of its own) - and the most it names (a halo's neighbours are at most
 *  three at a corner; the Worker reads no more than this). */
export const HALO_OF_PARAM = 'of';
export const HALO_OF_MAX = 9;
/** SCALE5a (2026-10-10, Mac: "we just hit 500 online people"): THE REASON A BUSY CLOSE GIVES WHEN THE HELLO'S TOKEN WAS
 *  NEVER READ. A room's hello gate is asked before the token (server/src/index.js - a refused hello costs no signature
 *  check), so the token such a hello carried is unspent in that room and may open it on the retry. The client counted
 *  it spent and minted afresh: at a relay deploy the hub's gate refuses hundreds of the reconnect wave, and every refusal
 *  was another mint of a dozen statements against the one account database (SCALE3: a storm minted once a player and
 *  once more a busy refusal). Said in the close's REASON, the code unchanged: a client before this reads the code alone
 *  and mints as it did. A gate asked after the token (a battle's, a floor's, a realm's) closes 'busy' as before. */
export const BUSY_TOKEN_UNREAD = 'busy, token unread';
