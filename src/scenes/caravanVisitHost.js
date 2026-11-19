// HOST-SPLIT (DFO-78): caravanEntryWord, caravanEntryRow, caravanEntryTurn, caravanDoorOpen, caravanVisitMay and
// caravanVisitEnter (WAGONS2-VISIT) - split out of bootWorld's closure into their own home, moved verbatim.
// onlineOn, online, modes, social and myGuildTag are all declared later in bootWorld than this cluster's original
// position, so each is read through a getter (safe regardless of order - a getter only touches the binding when
// actually called, long after setup finishes). _hccDirty is a host flag other code also sets, so a setter bridge
// (markHccDirty) replaces the direct assignment this cluster used to make. caravanRooms, wagonRiders and townTalk
// are all declared earlier and never reassigned, so they travel as stable references.
import { caravanEntryOf, setDrivenCaravanEntry, caravanMayEnter, CARAVAN_VISIT_TEXT } from '../systems/caravanVisit.js';
import { HOME_ENTRY_WORDS, homeNextEntry } from '../systems/online/onlineHomes.js';
import { activeWagonItem, activeWagonKind } from '../systems/wagon/wagonKinds.js';
import { playerEntity } from '../characters/playerEntity.js';
import { caravanRoomOf } from '../net/privateInterior.js';

/**
 * @param deps {{ caravanRooms, wagonRiders, townTalk, markHccDirty, getOnlineOn: () => boolean,
 *   getOnline: () => any, getModes: () => any, getSocial: () => any, getMyGuildTag: () => any }}
 */
export function createCaravanVisitHost({
  caravanRooms, wagonRiders, townTalk, markHccDirty, getOnlineOn, getOnline, getModes, getSocial, getMyGuildTag,
}) {
  // ═══ WAGONS2-VISIT - A CARAVAN'S DOOR ONLINE (systems/caravanVisit.js): who comes in, "Like an online home" ═══════════
  /** Who may enter my caravan, as its word says it (`we`), with my guild's tag when it is my guild's (`wg`) - null
   *  offline (the room is then the save's alone) or with no caravan driven. */
  const caravanEntryWord = () => {
    if (!getOnlineOn() || activeWagonKind(playerEntity.items ?? []) !== 'caravan') return null;
    const entry = caravanEntryOf(activeWagonItem(playerEntity.items ?? []));
    return { entry, guild: entry === 'guild' ? getMyGuildTag() : null };
  };
  /** My parked caravan's row: "Who may enter: Only me" (a home's own words, systems/online/onlineHomes.js HOME_ENTRY_WORDS). */
  const caravanEntryRow = () => { const w = caravanEntryWord(); return w ? CARAVAN_VISIT_TEXT.entryRow(HOME_ENTRY_WORDS[w.entry]) : null; };
  /** Its press: who may enter moved on, round as a home's door turns (homeNextEntry) - kept on the caravan, said on its
   *  word at once - and said. */
  const caravanEntryTurn = () => {
    const w = caravanEntryWord();
    const next = w ? setDrivenCaravanEntry(playerEntity.items ?? [], homeNextEntry(w.entry)) : null;
    if (!next) return null;
    markHccDirty();
    return CARAVAN_VISIT_TEXT.entryLine(HOME_ENTRY_WORDS[next]);
  };
  /** Whether another's parked caravan opens to me: online at a relay that keeps caravans' rooms, outdoors, its owner's
   *  word read as a home's door reads it - my party's handles (the relay's), my guild's tag. */
  const caravanDoorOpen = (t) => caravanMayEnter(t, { partyNames: (getSocial()?.others?.() ?? []).map((m) => m.name).filter((n) => typeof n === 'string' && n.length > 0), guild: getMyGuildTag() });
  const caravanVisitMay = (t) => !!getOnline()?.caravanOk && getOnline().status === 'open' && (getModes()?.mode ?? 'exterior') === 'exterior' && caravanDoorOpen(t)
    && !wagonRiders?.seated();   // never from a seat in another's wagon (its row offered, its press said nothing)
  /** Its press: into it, through the same door as my own (scenes/caravanRoom.js visit) - its room the record's key. */
  const caravanVisitEnter = (t) => {
    const room = caravanRoomOf(t?.k);
    if (!room || !caravanVisitMay(t)) { townTalk.say(CARAVAN_VISIT_TEXT.shut(t?.owner || 'another player')); return false; }
    return caravanRooms.visit(t, room);
  };

  return { caravanEntryWord, caravanEntryRow, caravanEntryTurn, caravanDoorOpen, caravanVisitMay, caravanVisitEnter };
}
