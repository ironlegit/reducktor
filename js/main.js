// PWA
const swSupported = "serviceWorker" in navigator;
const secureContext =
  location.protocol === "https:" ||
  location.hostname === "localhost" ||
  location.hostname === "127.0.0.1";

if (swSupported && secureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

// HELPER FUNCTIONS
function flushOutput() {
  document.getElementById("clipboardOut").value = "";
}
function flushInput() {
  document.getElementById("clipboardIn").value = "";
}
function flushCustomWords() {
  document.getElementById("redactCustomWords").value = "";
}

// REDACTION FUNCTIONS
const MAX_TEXT_BYTES = 500_000;

// DOM Wrapper: Gets text and applies redaction function
async function redactTxtDOM(redactFunc, replacement = "█████") {
  const inEl = document.getElementById("clipboardIn");
  const outEl = document.getElementById("clipboardOut");
  const source = outEl.value.trim() ? outEl : inEl;

  const text = source.value;
  if (new Blob([text]).size > MAX_TEXT_BYTES) {
    alert(`Text exceeds the ${MAX_TEXT_BYTES / 1000} KB limit.`);
    return;
  }

  // Auto flush output when input empty
  if (inEl.value.trim() === "") {
    flushOutput();
  }

  // Apply redaction on output if non-empty
  outEl.value = redactFunc(source.value, replacement);
}

// Custom entity level function
// NOTE: To debug Compromise tokens use console.log(JSON.stringify(nlp(txt).places().json(), null, 2));

async function runRedactor(transform) {
  try {
    await redactTxtDOM(transform);
  } catch (err) {
    // clipboard read can reject (permission denied, tab unfocused)
    console.error("redaction failed");
  }
}

// Stragegy: Use Compromise NLP or simple Regex for pre-defined categories
function redactOrgs() {
  void runRedactor((txt) => {
    return nlp(txt)
      .organizations()
      .replaceWith(getPlaceholder("org"))
      .all()
      .text();
  });
}

function redactNames() {
  void runRedactor((txt) => {
    return nlp(txt).people().replaceWith(getPlaceholder("name")).all().text();
  });
}

function redactEmails() {
  void runRedactor((txt) => {
    return nlp(txt).emails().replaceWith(getPlaceholder("email")).all().text();
  });
}

function redactPlaces() {
  void runRedactor((txt) => {
    return nlp(txt).places().replaceWith(getPlaceholder("place")).all().text();
  });
}

// Comrpomise doesn't handle international formats well atm
function redactPhones() {
  const phoneRegex =
    /(?<!\S)(?:\+\d{1,4})?[-. (]{0,3}\d{2,3}[-. )]{0,3}\d{3}[-. ]{0,3}\d{3,4}(?: *x\d+)?(?!\d)/g;
  void runRedactor((txt) => replacePattern(txt, phoneRegex));
}

// Strategy: Regex-based patterns for phone numbers
function replacePattern(txt, regex, replacement = "█████") {
  return txt.replace(regex, replacement);
}

// Handling dates with compromise date

nlp.plugin(compromiseDates);
async function redactDates() {
  void runRedactor((txt) => {
    // Avoid redacting prepositions (e.g. after) and weekdays and month names
    const exclusionList = ["Preposition", "Determiner", "Ordinal", "Noun"];
    const dates = nlp(txt).dates().json();
    const filteredTerms = [];

    for (const date of dates) {
      for (const term of date.terms) {
        const skipTerm = term.tags.some((tag) => exclusionList.includes(tag));
        if (!skipTerm) {
          filteredTerms.push(term);
        }
      }
    }

    let out = txt;

    for (const term of filteredTerms) {
      out = out.replace(term.text, getPlaceholder("date"));
    }

    return out;
  });
}

// Strategy: Use regex with word boundaries for custom words
/*
 * Custom word redaction:  pattern engine (drop-in replacement for
 * replaceWords() + redactText()).
 */

// Size cap to reduce attack surface
const RP_LIMITS = { maxPatterns: 500, maxPatternLength: 200 };
// TODO: Allow trailing whitespaces? "Peter /%/ Reuben" vs "Peter/%/Reuben"
const RP_SEPARATOR = /\s*\/%\/\s*/;
const RP_SEPARATOR_LITERAL = "/%/";

// Escape Regex metachars, quantifiers and wildcards
// Example: "C++" results as "C\+\+"
function escapeRegexMeta(s) {
  // "$&" -> use entire matched substring
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Parser for redaction-clipboard
// Parses each line and creates plain (w/o replacement) or pair (w replacements) patterns
function parsePatternLines(rawLines) {
  const pairs = []; // [target, replacement]
  const plain = new Set(); // patterns replaced by default placeholder
  let count = 0;

  for (const raw of rawLines) {
    // Gates: Trim, skip empty lines and enforce size caps
    const line = raw.trim();
    if (!line) continue;
    if (++count > RP_LIMITS.maxPatterns) break;
    if (line.length > RP_LIMITS.maxPatternLength) continue;

    // Patterns w/o replacement
    if (!line.includes(RP_SEPARATOR_LITERAL)) {
      plain.add(line);
      continue;
    }

    // Everything after the 1st separator is the replacement
    // Any additional separators stay literal to keep behavior stays predictable
    const [target, ...rest] = line.split(RP_SEPARATOR);
    const replacement = rest.join(RP_SEPARATOR_LITERAL).trim();

    if (target && replacement) {
      pairs.push([target, replacement]);
    } else if (target) {
      // Handle patterns with a replacement seperator but not replacement
      plain.add(target);
    }
  }
  return { pairs, plain };
}

// Build map of all the plain and paired patterns
function buildPatternMap(rawLines, reversed) {
  const { pairs, plain } = parsePatternLines(rawLines);
  const map = new Map();

  // Reverse order of the pairs when reverse is on
  if (reversed) {
    // Plain patterns have no inverse and are ignored
    // Edge case: duplicate replacement words are ambiguous; last pair wins.
    for (const [target, replacement] of pairs) {
      map.set(replacement, target);
    }
  } else {
    //
    for (const p of plain) map.set(p, null);
    // Pairs are set last: they always win over a plain pattern for the
    // same word, regardless of line order.
    for (const [target, replacement] of pairs) {
      map.set(target, replacement);
    }
  }
  return map;
}

// Build Regex pattern
// Note: Requires lookbehind (all modern browsers, Safari 16.4+).
function buildRedactionRegex(targets, { ignoreCase = false } = {}) {
  const flags = ignoreCase ? "giu" : "gu";

  const alternation = [...targets]
    // Longest-first so "Peterson" wins over "Peter".
    .sort((a, b) => b.length - a.length)
    // Escape meta chars
    .map(escapeRegexMeta)
    .join("|");

  // Note: Unicode-aware boundaries also matches "Peter!" or "#Peter"
  try {
    return new RegExp(
      `(?<![\\p{L}\\p{N}])(?:${alternation})(?![\\p{L}\\p{N}])`,
      flags,
    );
  } catch {
    return null;
  }
}

function applyPatterns(
  txt,
  patternMap,
  defaultReplacement,
  { ignoreCase = false } = {},
) {
  if (patternMap.size === 0) return txt;

  const regex = buildRedactionRegex(patternMap.keys(), { ignoreCase });

  // Function replacer: "$&" or "$1" are inserted verbatim and not treated as match references
  // single pass guarantees replacements are never re-processed by other patterns.
  // Coalescing is used to handle pairs (LHS) or plain (RHS)
  return txt.replace(
    regex,
    (match) => patternMap.get(match) ?? defaultReplacement,
  );
}

async function redactText({ reversed = false, ignoreCase = false } = {}) {
  const el = document.getElementById("redactCustomWords");
  const patterns = buildPatternMap(el.value.split("\n"), reversed);

  try {
    if (patterns.size === 0) {
      alert("Please enter patterns to redact.");
      return;
    }
    await redactTxtDOM((txt) =>
      applyPatterns(txt, patterns, getPlaceholder("custom"), {
        ignoreCase,
      }),
    );
  } finally {
    // drop all pattern references after redaction
    patterns.clear();
  }
}

// Demo mode

const DEMO_TEXT = `My name is Doug Rattmann from Sweden and I am getting this error message:
[2026-10-15 14:32:45] INFO: Initializing payment service
[2026-10-15 14:32:46] DEBUG: Connecting to CryptoScam API with key: cs_live_51HyJ4K2eZvX5NM7dj10w7X2AzAVUPm9SoL0HuV99umP9qR0sTu1vW
[2026-10-15 14:32:47] INFO: Authentication successful
[2026-10-15 14:32:48] ERROR: Failed to process payment. Response: {"error": "Invalid card", "api_key_used": "cs_live_51HyJ4K2eZvX5NM7dj10w7X2AzAVUPm9SoL0HuV99umP9qR0sTu1vW"}


My username is doug@umbrella-corp.com by the way.

I work for Umbrella Corp. You can contact me on +1 (333) 444 1234.
`;

const DEMO_PATTERNS =
  "Doug Rattmann /%/ John Doe" +
  "\n" +
  "cs_live_51HyJ4K2eZvX5NM7dj10w7X2AzAVUPm9SoL0HuV99umP9qR0sTu1vW";
