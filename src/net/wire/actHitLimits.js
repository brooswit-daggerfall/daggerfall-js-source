// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 3): moved out of src/net/wire.js verbatim - the hit and action-frame
// rate/byte bounds, a leaf with no dependency on any other wire schema/validator. wire.js imports and
// re-exports this file, so every existing import path and name is unchanged.

/** AUDIT WORLD2 A6: the hits a room forwards onto its host's one socket a second, all joiners together. */
export const HIT_ROOM_HZ_MAX = 60;
/** AUDIT WORLD2 A6: a joiner's own hits a second, at home - the pose bucket's headroom over the client's POSE_HZ (10),
 *  so a blow never starves the joiner's poses at the relay and an over-rate blow is refused to its caller. */
export const HIT_HZ_MAX = 10;
/** WORLD3: the action frames a room fans a second, all senders together - a door, a lever, a platform moved. */
export const ACT_ROOM_HZ_MAX = 30;
/** AUDIT WORLD3 A1: a room's act fan spends this many bytes a second - the frame's size times its listeners, the
 *  same law AUDIT WORLD2 A5 wrote for the foes fan. Counting FRAMES alone left the cost unbounded in bytes: six
 *  hello'd sockets sending the largest act frame at their own rate is 119.6 MiB/s out of one Durable Object, 30x
 *  the foes fan's ceiling. A door's honest traffic is a few kilobytes a second even in a full room, so this sits
 *  well above every real cascade and far below the hole. */
export const ACT_ROOM_BYTES_PER_S = 1024 * 1024;
/** SLAM13 (2026-09-16, AUDIT SLAM A1): ONE SENDER'S SHARE OF THE ACT FAN. SLAM11 made the room's act bucket borrow so
 *  a big door lands whole - and a borrowing bucket is a bucket one sender can drive into debt on purpose: a modified
 *  client sending the largest act (MAX_FRAME_BYTES) to a full room charged 16 KiB x 255 = 4 MiB against a 1 MiB rate,
 *  four seconds of debt per frame, at ACT_HZ_MAX. Everyone else's doors, levers and chests were refused for as long as
 *  it kept it up. So a sender's fan is charged to ITS OWN borrowing bucket first, at a sixteenth of the room's rate,
 *  and only a frame its own bucket admits is charged to the room's: sixteen honest senders fill the room's rate
 *  exactly, one flooder can hold at most a sixteenth of it, and an honest door (a few KiB to a room) still lands
 *  whole and at once. */
export const ACT_SENDER_BYTES_PER_S = ACT_ROOM_BYTES_PER_S / 16;
/** AUDIT WORLD6b-iii(c) C3: a DESTINATION's HIT bytes a second (AUDIT 68, beside the destination's frame funnel) - the hit frame
 *  carries a corpse's GRANT since WORLD6b-iii(c) (up to a frame's worth of items), so the arm that was a 150-byte control
 *  channel is a bulk one and counts its bytes as the foes and the acts do (AUDIT WORLD3 A1's law); over it a blow is dropped, nobody struck. */
export const HIT_ROOM_BYTES_PER_S = 256 * 1024;
/** WORLD3: a client's action frames a second - a click's worth, on their own bucket at the relay (a door never
 *  starves a pose) and refused to the caller at home past it. */
export const ACT_HZ_MAX = 5;
