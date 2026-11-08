// @ts-check
// DFO-77 (WIRE-SPLIT checkpoint 7): moved out of src/net/wire.js verbatim - the player name and chat/line
// text sanitizers. nameAllowed/maskText come from net/nameFilter.js, already a direct wire.js import
// before this file existed (NAME-F2/TEXT-F1), so that file's own position in the relay's import graph is
// unchanged; NAME_MAX and CHAT_MAX come from their sibling leaf modules (lookConstants.js, checkpoint 1,
// and chatMessage.js, checkpoint 2), both already-extracted leaf files - none of these three add a new
// file to the graph beyond this one. INVISIBLE, EMOJI_PICTO and EMOJI_TAIL were already module-private
// `const`s in wire.js (not exported, used only inside visibleText) and stay module-private here too - used
// only inside this file's own visibleText, never imported by wire.js or anything else. wire.js imports and
// re-exports FALLBACK_NAME, sanitizeName, visibleText, sanitizeChat, wordsLine and foldBlankLines, so every
// existing import path and name for those is unchanged.
import { nameAllowed, maskText } from '../nameFilter.js';
import { NAME_MAX } from './lookConstants.js';
import { CHAT_MAX } from './chatMessage.js';

/** The name a refused one becomes. Not a mask (`C**` is a shape a
 *  player treats as a puzzle) and not an error the relay could not
 *  deliver anyway - just the default everyone starts as. */
export const FALLBACK_NAME = 'Traveller';

/**
 * A name the room will show: printable ASCII, trimmed, bounded, never
 * empty - and NAME-F2, never one the filter refuses.
 *
 * THE FILTER RUNS HERE BECAUSE HERE IS THE ONLY PLACE IT CANNOT BE
 * SKIPPED. The pane refuses a bad name at entry with a reason, which
 * is the half a player sees; this is the half that holds when the
 * client is not ours. `parse` runs it on every `hello` the relay
 * takes, and the client runs it again on every peer name it is told -
 * so a modified client can neither publish a refused name nor be shown
 * one. A check that only lives in the UI is a check that a devtools
 * console removes.
 *
 * Idempotent, as the rest of this module is: what comes out is a name
 * the filter allows, so running it twice changes nothing.
 */
export function sanitizeName(name) {
  let s = '';
  for (const ch of String(name ?? '')) { const c = ch.charCodeAt(0); if (c >= 32 && c <= 126) s += ch; }
  s = s.trim().slice(0, NAME_MAX);
  if (!s) return FALLBACK_NAME;
  return nameAllowed(s) ? s : FALLBACK_NAME;
}

/** What a chat line may not carry: every FORMAT character (Unicode Cf -
 *  the bidi controls, the zero widths, the joiners, the soft hyphen, the
 *  tag block, the BOM: AUDIT CHAT A4 - five hand-written ranges missed
 *  U+061C and the tags) and the variation selectors bar U+FE0F, which
 *  emoji presentation needs. EMOTE1: bar the one joiner sanitizeChat
 *  keeps between two pictographs, which is how an emoji is joined. */
const INVISIBLE = /[\p{Cf}︀-︎\u{E0100}-\u{E01EF}]/u;
/** EMOTE1: a pictograph - an emoji's base (Unicode Extended_Pictographic: the faces, the people, the hearts, the
 *  signs a joiner makes a profession of) - and what may follow one inside an emoji: its presentation selector, a skin
 *  tone, the keycap's enclosing mark. */
const EMOJI_PICTO = /\p{Extended_Pictographic}/u;
const EMOJI_TAIL = /[️⃣\u{1F3FB}-\u{1F3FF}]/u;

/** WHAT A PLAYER'S WORDS MAY CARRY, whatever surface draws them: control and format characters gone (a line cannot
 *  rewrite the line before it, or hide in zero width), a lone surrogate gone (B3: half a character is not a character),
 *  a stack of combining marks cut to three (A4: two hundred on one letter paint over the game), and the one joiner
 *  EMOTE1 keeps between two pictographs. Every other character is a person's own. No whitespace is collapsed and
 *  nothing is bounded here: those are the surface's (a chat line is one line of CHAT_MAX; MAIL1's letter keeps its
 *  lines - net/letterLaw.js), which is why MAIL1 took this loop out of sanitizeChat rather than copying it - one law
 *  for the characters, not two that drift. A newline is a control character and goes, so a caller that keeps lines
 *  splits on them first. Idempotent. */
export function visibleText(text) {
  let s = '';
  const cps = [...String(text ?? '')];
  let inEmoji = false;   // EMOTE1: the last thing kept was a pictograph, or its selector or skin tone
  for (let i = 0; i < cps.length; i++) {
    const ch = cps[i];
    const c = ch.codePointAt(0);
    // EMOTE1 (2026-09-23, Addison Knox: "Emotes, be it emojis or additional animations"): THE ONE JOINER KEPT. A zero
    // width joiner BETWEEN TWO PICTOGRAPHS is what makes a family, a profession, a rainbow flag - one emoji, drawn as
    // one glyph - and it hides nothing there: a pictograph stands on each side of it, in plain sight. Anywhere else it
    // is the invisible it always was (between letters it splits a word a filter reads), and it goes.
    if (c === 0x200d) {
      if (inEmoji && i + 1 < cps.length && EMOJI_PICTO.test(cps[i + 1])) s += ch;
      continue;
    }
    if (c < 32 || (c >= 0x7f && c <= 0x9f) || (c >= 0xd800 && c <= 0xdfff) || INVISIBLE.test(ch)) continue;
    s += ch;
    inEmoji = EMOJI_PICTO.test(ch) || (inEmoji && EMOJI_TAIL.test(ch));
  }
  return s.replace(/(\p{M}{3})\p{M}+/gu, '$1');
}

/** A chat line the room will relay: the characters a player's words may carry (visibleText), whitespace collapsed,
 *  trimmed, bounded - or '' when nothing is left to say - and TEXT-F1: every word the filter catches starred
 *  (net/nameFilter.js maskText - the line never longer, its marks kept). Idempotent, so what the client sends the relay
 *  takes (the panel is DOM text: nothing here is markup); and the relay runs it too, so a line from a client that never
 *  did is starred for everyone it reaches. */
export function sanitizeChat(text) {
  let s = visibleText(text).replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
  // the bound can fall inside a pair (no half of a character) or just past a joiner, whose pictograph it cut away
  // (EMOTE1: a joiner with nothing after it joins nothing) - either leaves a tail a second pass would take; it goes now
  while (/[\uD800-\uDBFF]$/.test(s) || s.endsWith('‍')) s = s.slice(0, -1);
  return maskText(s.trim());
}

/** MAIL1 + JOURNAL1: ONE LINE OF A PLAYER'S WORDS WHERE THE WORDS KEEP THEIR LINES - a letter's (net/letterLaw.js) and a
 *  journal page's (the page law below): the characters a player's words may carry (visibleText), a tab one space, every
 *  run of whitespace one space (the two Unicode line separators with it: a line is one line), trimmed; '' for a line
 *  with nothing on it, which is the blank line between two paragraphs. MAIL1 wrote it for the letter; JOURNAL1 moved it
 *  here when a page needed the same law, so a letter kept in a journal and a page sent as a letter are cleaned by one
 *  law, not two that drift. Idempotent. */
export const wordsLine = (line) => maskText(visibleText(String(line ?? '').replace(/\t/g, ' ')).replace(/\s+/g, ' ').trim());   // TEXT-F1: its words starred as a chat line's

/** ...and those lines laid out: a run of blank lines one blank line, none at either end. A new array; idempotent. */
export function foldBlankLines(lines) {
  const out = [];
  for (const line of lines) {
    if (!line && (!out.length || out[out.length - 1] === '')) continue;
    out.push(line);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out;
}
