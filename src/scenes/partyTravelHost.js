// HOST-SPLIT (DFO-78): partyPlaceName, partyTripFare, withNightfall, sayWithNightfall, partyTravelRefusal and
// partyTravelJourney - split out of bootWorld's closure into their own home, moved verbatim. `getModes` is
// per-instance state the host reassigns during play, read through a getter (safe regardless
// of order - a getter only touches the binding when actually called, long after setup finishes). locationIndex,
// travelFareDeps, playerTravelOrigin, maps, mapDict, worldMoveBusy, duelEnemyNear, cityGuards, exteriorFoes,
// navalHostileNear, wildTeleportRefused, veilRefused, fastTravelTo, townTalk and CANNOT_TRAVEL_ENEMIES_TEXT are
// stable, never-reassigned references passed straight through.
import { TravelPopUpWindow } from '../ui/travel/travelPopUp.js';
import { inBay as onTheBay } from '../world/tamriel/tamrielFrame.js';
import { locationSummaryAt as travelLocationSummaryAt } from '../systems/map/mapDirectory.js';
import { guildFastTravel } from '../systems/guild/guildVariants.js';
import { playerEntity } from '../characters/playerEntity.js';
import { diseaseCount } from '../systems/diseases.js';
import { poisonCount } from '../systems/poisons.js';
import { worldNightfallText, skyMinutes } from '../systems/worldTick.js';
import { hudFade } from '../ui/fadeLayer.js';
import { areEnemiesNearby } from '../systems/encounters.js';
import { careerFastTravelBlock, racialFastTravelBlock } from '../systems/vampirism.js';
import { localizedText } from '../systems/textManager.js';
import { teleportLanding } from '../systems/wild/zoneSafe.js';
import { PARTY_TRAVEL_TEXT } from '../systems/party/partyTravelLaw.js';

/**
 * @param deps {{ locationIndex, travelFareDeps, playerTravelOrigin, maps, mapDict, worldMoveBusy, duelEnemyNear,
 *   cityGuards, exteriorFoes, navalHostileNear, wildTeleportRefused, veilRefused, fastTravelTo, townTalk,
 *   CANNOT_TRAVEL_ENEMIES_TEXT, getModes: () => any }}
 */
export function createPartyTravelHost({
  locationIndex, travelFareDeps, playerTravelOrigin, maps, mapDict, worldMoveBusy, duelEnemyNear,
  cityGuards, exteriorFoes, navalHostileNear, wildTeleportRefused, veilRefused, fastTravelTo, townTalk,
  CANNOT_TRAVEL_ENEMIES_TEXT, getModes,
}) {
  // ── PARTY-TRAVEL ──
  // The session is systems/party/partyTravel.js over the law in systems/party/partyTravelLaw.js (whose header carries the design);
  // what is here is its seams, this host's own. ONLINE ONLY: every door in the session asks for a party first, and
  // `social` is built by socialStart alone. PARTY-REST's shape, mirrored: the leader's proposal rides the leader's own
  // party pose, a gathered member's answer rides theirs, "gathered" is the rest law's own near (nearPartyMembers), a
  // seat the hub marked offline is nobody here. The prompts are ui/yesNoBox.js's box - DFU's parchment on the classic
  // skin, the enhanced card on the other - in this host's overlay slot, only while it is free.
  /** A place's name for the party's lines - the location on the pixel, else what the pose called it. */
  const partyPlaceName = (to, fallback = '') => locationIndex.get(`${to.x},${to.y}`)?.name || fallback || 'the wilderness';
  /** A FAST TRAVEL, PRICED AS THE MAP PRICES IT - the travel map's own popup (ui/travel/travelPopUp.js), made
   *  headless over the SAME dep bag both maps read (travelFareDeps): its refresh is calculateTravelTime, the Temple of
   *  Akatosh's blessing, calculateTripCost and the Travel Options scale, and its enoughGoldCheck is the two-sided gold
   *  gate - so a party journey costs what the map would have charged, to the piece. `opts` are the popup's three
   *  toggles, through its own ship restriction. The walked arm (Travel Options' player-controlled trip) is not taken: a
   *  party journey is the map's FAST travel, which is what lands beside a leader or with a party. */
  function partyTripFare(to, opts) {
    const pop = new TravelPopUpWindow({ x: to.x, y: to.y }, {
      ...travelFareDeps(),
      getPlayerPixel: playerTravelOrigin,
      getClimateIndex: (x, yy) => maps.getClimateIndex(x, yy),
      locationSummary: () => (onTheBay(to.x, to.y) ? travelLocationSummaryAt(mapDict, to.x, to.y) : null),
    });
    pop.speedCautious = !!opts?.speedCautious; pop.sleepModeInn = !!opts?.sleepModeInn; pop.travelShip = !!opts?.travelShip;
    pop.enforceShipRestriction();
    pop.refresh();
    return {
      opts: { speedCautious: pop.speedCautious, sleepModeInn: pop.sleepModeInn, travelShip: pop.travelShip },
      computed: { ...pop.trip, minutes: guildFastTravel(playerEntity, pop.trip.minutes) },   // the popup's own hand-over: the blessed minutes
      afford: pop.enoughGoldCheck(),
      coinsShort: (pop.deps.gold?.() ?? 0) >= pop.trip.totalCost && (pop.deps.goldPieces?.() ?? 0) < pop.trip.piecesCost,   // the gate's second half alone
      unwell: diseaseCount(playerEntity) + poisonCount(playerEntity) > 0,   // the popup's own warning, said on the prompt
    };
  }
  /** A daylight refusal and, online, when the world's night falls (worldTick.js worldNightfallText) - the one
   *  wait a rest cannot shorten, because the sun is everyone's. Offline the refusal alone, as DFU says it. */
  function withNightfall(text) { const nf = worldNightfallText(); return nf ? `${text} ${nf}` : text; }
  /** The same words on the HUD as TWO rows - the classic HUD draws a line unwrapped and centred,
   *  and the refusal with its nightfall ran ~485 native px, off both edges of the screen with the minutes lost; the
   *  chat's PARTY-TRAVEL refusal wraps and keeps the one line (withNightfall above). */
  function sayWithNightfall(text) { townTalk.say(text); const nf = worldNightfallText(); if (nf) townTalk.say(nf); }
  /** THE MAP DOOR'S REFUSALS, for a journey that does not pass through the map - the rungs toggleTravelMap
   *  asks before the map opens (an enemy or a duel near, the career's and the racial override's sunlight), with what a
   *  journey begun off the map must also be: outdoors (the map opens nowhere else), alive, and not already moving.
   *  The words are the door's own. Null when nothing refuses. */
  function partyTravelRefusal() {
    if ((getModes()?.mode ?? 'exterior') !== 'exterior') return PARTY_TRAVEL_TEXT.inside;
    if (!(playerEntity.health > 0) || worldMoveBusy()) return PARTY_TRAVEL_TEXT.off;
    if (duelEnemyNear() || areEnemiesNearby([...cityGuards.guards, ...exteriorFoes.foes]) || navalHostileNear()) return localizedText('cannotTravelWithEnemiesNearby', CANNOT_TRAVEL_ENEMIES_TEXT);   // A hostile ship in reach too
    const nowMin = Math.floor(skyMinutes());   // The sky's sun
    const sun = (careerFastTravelBlock(playerEntity, nowMin) ?? racialFastTravelBlock(playerEntity, nowMin))?.text ?? null;   // The career's rung first, as the door asks it
    return sun ? withNightfall(sun) : null;   // The door's own words, and when the world's night falls
  }
  /** The journey itself - the travel popup's own order (ui/travel/travelPopUp.js tick): the screen smashed to
   *  black, then fastTravelTo, whose arrival fades it back; a journey that did not go clears it. */
  const partyTravelJourney = (pick, opts, computed) => {
    if (pick?.besideAt && (wildTeleportRefused(pick.pixel ?? null, teleportLanding(pick.besideAt())) || (!pick.veil && veilRefused(pick.pixel ?? null)))) return Promise.resolve(false);   // nor to a leader across the Veil - VEIL-PARTY: but a member following her captain's crossing (veilParty.js `veil`)   // PVPDUNGEONS: no teleport to the leader into, out of or inside the zone (a party's own journey on the zone's roads is fastTravelTo's, under wildTravelGate)
    hudFade.smashHUDToBlack();
    return fastTravelTo(pick, opts, computed).then((went) => { if (!went) hudFade.clearFade(); return !!went; },
      (e) => { console.error('[party-travel] the journey failed:', e); hudFade.clearFade(); return false; });
  };

  return { partyPlaceName, partyTripFare, sayWithNightfall, partyTravelRefusal, partyTravelJourney };
}
