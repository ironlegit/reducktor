<p align="center">
  <img src="assets/reducktor.svg" alt="reducktor" width="320">
</p>

<p align="center">
  <a href="https://github.com/ironlegit/reducktor/tags"><img alt="Version" src="https://img.shields.io/github/v/tag/ironlegit/reducktor?filter=v*"></a>
  <a href="https://github.com/ironlegit/reducktor/actions/workflows/vendor-audit.yml"><img alt="Vendor audit" src="https://github.com/ironlegit/reducktor/actions/workflows/vendor-audit.yml/badge.svg"></a>
  <a href="https://sonarcloud.io/dashboard?id=ironlegit_reducktor"><img alt="Quality Gate Status" src="https://sonarcloud.io/api/project_badges/measure?project=ironlegit_reducktor&metric=alert_status"></a>
  <a href="https://sonarcloud.io/dashboard?id=ironlegit_reducktor"><img alt="Maintainability Rating" src="https://sonarcloud.io/api/project_badges/measure?project=ironlegit_reducktor&metric=sqale_rating"></a>
  <a href="https://sonarcloud.io/dashboard?id=ironlegit_reducktor"><img alt="Security Rating" src="https://sonarcloud.io/api/project_badges/measure?project=ironlegit_reducktor&metric=security_rating"></a>
  <a href="https://sonarcloud.io/dashboard?id=ironlegit_reducktor"><img alt="Bugs" src="https://sonarcloud.io/api/project_badges/measure?project=ironlegit_reducktor&metric=bugs"></a>
</p>

**Re🦆tor** is a small privacy-first web app that scrubs sensitive information from text before you share it.

Need to send logs to support, but not sure the API key is buried in there? Debugging with an LLM, but not keen on leaking every path, token and secret on your machine?

<div align="center">

### Paste → Redact → Copy

</div>

# Features

- **Entity Redactors:** One click redacts a whole category: _names_, _dates_, _phone numbers_, _emails_, _places_, and _organizations_.
- **Custom Words:** Redact or replace the literal words and phrases you specify.

# How to use

1. Paste your text into the **Original** pane.
2. Choose what to scrub:
   - **Entity Redactors:** Click _Names_, _Dates_, _Phones_, _Emails_,
     _Places_, or _Orgs_ to redact a whole category at once.
   - **Custom Words:** Type your own words or phrases, one per line, and
     click **Redact Words**.
3. The result appears in the read-only **Redacted** pane. Your original is
   never modified.
4. Click the copy icon to copy the result. The trash icons clear the
   original, the word box, or the output.

> Try it without pasting anything sensitive: open the settings panel (top
> left), and under **Demo mode** click **Load Example**. The same panel sets
> the placeholder style (**Block** `█████` or **Labelled** `[REDACTED-DATE]`).

## Entity Redactors

Each button redacts one category of sensitive data, detected by the [Compromise](https://github.com/spencermountain/compromise) NLP library. The library is vendored and runs entirely in your browser. There are no API calls.

- **Names:** first and last names. Coverage is best for Anglophone names.
- **Dates:** numeric dates like `2026-11-24` or `11/24/2026`. Ordinals (`23rd September`), weekdays (`Monday`), and month names on their own (`September`) are not covered.
- **Phones:** phone numbers (regex-based).
- **Emails:** email addresses.
- **Places:** countries, cities, and regions.
- **Orgs:** organizations and company names.

## Custom Words

The word box takes one word or phrase per line. Each entry is redacted wherever it appears in the text, using your selected placeholder style.

To replace a word with a specific word instead of the placeholder, write `target /%/ replacement`. For example, `Peter /%/ Reuben` turns every "Peter" in the text into "Reuben".

> [!NOTE]
> Spaces around `/%/` are optional: `Peter/%/Reuben` works the same.

Entries are matched literally, never as regular expressions: `C++` matches `C++`. Matching is whole-words only, see the [edge cases](#edge-cases) below.

To keep redaction fast and the attack surface small, the word box is capped at 500 entries of 200 characters each and the input is capped at 500 KB.

### Edge cases

| Case                            | Entries in the box                         | Text                                     | Result                                                                                                           |
| ------------------------------- | ------------------------------------------ | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Substring safety                | `Peter`                                    | `Peterson met Peter.`                    | `Peterson met █████.`: Entries match whole words only, never inside longer words                                 |
| Pair beats plain                | `Peter /%/ Reuben` and `Peter`             | `Peter called.`                          | `Reuben called.`: `/%/` pairs always take precedence over plain patterns, regardless of line order               |
| Last pair wins                  | `Peter /%/ Reuben` and `Peter /%/ Günther` | `Peter called.`                          | `Günther called.`: When two pairs share a target, the last line is applied                                       |
| Word boundaries                 | `Peter`                                    | `Peter, #Peter, Peter! … 1Peter, aPeter` | `█████, #█████, █████! … 1Peter, aPeter`: Letters and digits count as word characters, punctuation and `#` don't |
| Multiple replacement separators | `Peter /%/ Reuben /%/ Günther`             | `Peter called`                           | `Reuben /%/ Günther called`: Additional separators stay literal by design. No double swapping.                   |
| Missing replacement             | `Peter /%/`                                | `Peter called`                           | `█████ called`: A missing replacement is treated like a plain entry. Like any plain entry, it has no inverse.    |

## Modifiers

### Reverse mode

> [!NOTE]
>
> - Reverse mode only affects `/%/` replacements
> - Plain redacted words have no inverse, information is lost.
> - If two entries map to the same replacement word, the last pair wins, hence choose unique replacements.

Swaps targets and replacements: `Peter /%/ Reuben` turns every "Reuben" in the text back into "Peter". Plain entries without `/%/` are ignored in reverse mode.

### Ignore Case

Switch on to match your custom words regardless of upper or lower case. Applies only to the word box, not to the entity redactors.

# Privacy

All patterns and replacements stay in your browser: nothing is stored, logged, or sent anywhere. See [PRIVACY.md](PRIVACY.md) for the full policy and how to verify it yourself.

# Dependencies

The entity redactors rely on the JS modules `compromise` and `compromise-dates`, except phone numbers are detected by a local regex instead.
Fixed versions are pinned in `package-lock.json` and vendored locally under `vendor/`.
See `vendor/MANIFEST.md` for exact versions and sources.

**Dependabot** tracks upstream releases and opens a PR when a newer version is
available. Vendor updates are generated by `scripts/vendor-audit.sh`.

**Reason**: Instead of loading NLP libraries from a public CDN at runtime, the
vendor pinned builds of compromise and compromise-dates are stored in `vendor/`.

> Check for vulnerabilities on [socket.dev](https://socket.dev) to be safe.

## Updating vendored libraries

> The first CI run on a fresh Dependabot PR is **red by design**
> Updating the vendored packages is a manual task.

1. Check out the Dependabot PR branch:
2. Regenerate the vendor files:
   `bash scripts/vendor-audit.sh`
3. Commit and push them to the same branch:
4. Wait for CI to go green, then merge the PR.

# Installation and Use

From the root folder, start a local development server with one of the following, then open the URL in your browser:

- `npx serve` serves at <http://localhost:3000>
- `python -m http.server 8000` serves at <http://localhost:8000>

# Credits

All fonts and icons are self-hosted, nothing is loaded from third-party servers.

- **[Syne Mono](https://fonts.google.com/specimen/Syne+Mono)** originally designed
  in 2017 by Bonjour Monde (Lucas Descroix) for the Art Center "Synesthésie",
  Saint-Denis. Licensed under the SIL Open Font License 1.1
  ([license file](assets/fonts/syne-mono-OFL.txt)). Served: latin, latin-ext.
- **[Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P)** designed
  by CodeMan38, based on the font design of 1980s Namco arcade games. Licensed
  under the SIL Open Font License 1.1
  ([license file](assets/fonts/press-start-2p-OFL.txt)). Served: latin, latin-ext.
- **Font Awesome Free 6.5.0** © Fonticons, Inc. Icons licensed under
  CC BY 4.0, fonts under the SIL Open Font License 1.1, code under the MIT
  License ([license file](assets/fontawesome/LICENSE.txt)).
