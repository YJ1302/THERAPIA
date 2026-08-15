# An open, offline-first reimplementation of the CBDF-1 classification and the ICF Core Set documentation forms

A dependency-free web application that reconstructs two complementary
functioning-assessment instruments: the **CBDF** — the physiotherapy diagnosis
classification instituted by COFFITO through Resolution no. 555/2022 and
revised as CBDF-1 (2025) — and the **ICF Core Set documentation forms**
published by the ICF Research Branch. Both are delivered with an independent
visual system, a trilingual interface, and a reviewer-runnable verification
suite.

**Status:** research prototype · educational and demonstration use
**Live entry point:** `index.html` (no build step, no server required)
**Verification:** 50/50 browser checks + headless dataset check, both reproducible (§7)

---

## Table of contents

1. [Summary](#1-summary)
2. [Statement of need](#2-statement-of-need)
3. [Background](#3-background)
4. [Data provenance](#4-data-provenance)
5. [Data model](#5-data-model)
6. [Formal specification of the algorithms](#6-formal-specification-of-the-algorithms)
6b. [The ICF Core Set forms](#6b-the-icf-core-set-forms)
7. [Verification and validation](#7-verification-and-validation)
8. [Software architecture](#8-software-architecture)
9. [Limitations and threats to validity](#9-limitations-and-threats-to-validity)
10. [Design methodology](#10-design-methodology)
11. [Internationalisation policy](#11-internationalisation-policy)
12. [Installation, use, reproduction](#12-installation-use-reproduction)
13. [Ethical and legal considerations](#13-ethical-and-legal-considerations)
14. [Related work](#14-related-work)
15. [How to cite](#15-how-to-cite)
16. [Glossary](#16-glossary)

---

## 1. Summary

The CBDF assigns a six-block alphanumeric code to a physiotherapy diagnosis,
so that a clinical judgement — *which* system, *what* status, and *how
severely* four functional axes are affected — becomes a single comparable
token such as `D03.00.1.2.3.4`.

This repository contains an independent reimplementation of that coding
workflow as a static web application. It provides:

- a **guided cascading classifier** with progressive disclosure and live code
  assembly across all 36 codes;
- a **retrieval interface** over the full classification (accent- and
  case-insensitive, conjunctive multi-term, domain-faceted);
- a **qualifier calculator** that maps an instrument score (Berg, MRC, NPRS, …)
  onto the ICF 0–4 severity scale, reproducing the reference banding exactly;
- a **collection workspace** with CSV export for multi-code patient records;
- a **trilingual interface** (Portuguese, Spanish, English) that deliberately
  leaves the normative clinical content untranslated;
- an **ICF Core Set documentation form builder** (§6b): 90 Core Sets,
  1,480 ICF categories, per-component qualifier scales, autosaving answers
  and CSV/print export;
- a **verification suite** that drives the real application rather than mocks.

The whole application is 6 files and ~484 kB uncompressed, runs from the
filesystem with no network access, and stores nothing outside the user's
browser.

### Dataset at a glance

| Quantity | Value |
|---|---:|
| Domains | 4 |
| Codes | 36 |
| Statuses | 82 |
| Qualifiers | 663 |
| Sub-qualifiers | 621 |
| Blocks per code | 4 (fixed) |
| Segments per emitted code | 6 (fixed) |
| Distinct expressible codes | 67,200 |

The full inventory is in [`docs/code-inventory.md`](docs/code-inventory.md)
(Appendix A), generated from the data itself.

### ICF Core Sets at a glance

| Quantity | Value |
|---|---:|
| Core Sets | 90 |
| Groups (condition families) | 6 |
| ICF categories in the catalogue | 1,480 |
| Distinct categories used by Core Sets | 500 |
| Core Set membership rows | 5,199 |
| Core Set size | 7–168 categories |
| Editions captured | Spanish, English |

---

## 2. Statement of need

Diagnostic classifications only deliver their benefit — comparability across
clinicians, services and studies — when practitioners can actually apply them
correctly and consistently. Four obstacles are typical, and all four are
addressable in software:

1. **Combinatorial load.** A CBDF code requires six coordinated decisions drawn
   from an inventory of 663 qualifiers and 621 sub-qualifiers. Unaided, this
   invites both omission and invalid composition.
2. **Severity calibration.** The ICF qualifier scale (0–4) is ordinal and
   relative. Practitioners routinely hold an instrument score (a Berg of 45, an
   MRC of 3) and must convert it to a qualifier — a step where informal rules of
   thumb diverge between clinicians.
3. **Access and pedagogy.** Teaching the classification, and using it in
   settings with unreliable connectivity, both benefit from an artefact that
   runs offline and can be inspected end-to-end.

4. **Assembling a documentation form by hand is error-prone.** An ICF Core Set
   may run to 168 categories, several Core Sets are routinely combined, and the
   rating scale is *not* uniform — Activities and Participation takes two
   ratings per category, environmental factors take a signed one. A builder
   that enforces the right scale per component removes a class of silent
   recording errors.

This project addresses all four in a form that is auditable: every clinical
string is in a single readable data module, every algorithm is specified in §6
and §6b, and every behavioural claim is re-executable by a reviewer in under a
second (§7). It is also, to our knowledge, the first openly documented
description of the CBDF code-composition and qualifier-banding rules in a form
independent of the original site's minified bundle.

**Intended users.** Physiotherapy students and educators; researchers coding
functional data; developers building health-record integrations who need a
reference implementation of the composition grammar.

**Not intended as** a certified clinical instrument, nor as a substitute for the
official register (§13).

---

## 3. Background

### 3.1 The ICF and the biopsychosocial model

The World Health Organization's International Classification of Functioning,
Disability and Health (ICF; *CIF* in Portuguese and Spanish) describes health
in two parts: **functioning and disability** (body functions and structures;
activities and participation) and **contextual factors** (environmental and
personal). Its central move is to separate *capacity* — what a person can do in
a standardised environment — from *performance*, what they actually do in their
own. Severity is recorded with a qualifier digit rather than prose.

### 3.2 Where the CBDF sits

The CBDF applies this frame specifically to physiotherapy, and pairs with the
Brazilian Reference for Physiotherapy Procedures (RBPF): **the CBDF names the
problem; the RBPF governs the response.** In the patient-management cycle —
examination → evaluation → diagnosis / prognosis → intervention → outcomes —
the CBDF occupies the diagnosis node and constrains everything downstream.

### 3.3 The four domains

Each domain answers a distinct clinical question, and the code's leading letter
identifies it:

| Prefix | Domain | Question | Codes |
|---|---|---|---:|
| `S` | Saúde | Is there a **risk** of kinetic-functional loss? | 10 |
| `D` | Deficiência | Which function or structure is impaired **now**? | 10 |
| `M` | Mobilidade | What can the person **execute**? | 9 |
| `P` | Participação | What does their **real life** permit? | 7 |

`S` and `D` populate the ICF's *body functions and structures*; `M` maps to
*activities*; `P` to *participation*.

---

## 4. Data provenance

### 4.1 Source

The clinical content originates from the public CBDF platform operated by
COFFITO at <https://cbdf.coffito.gov.br/>, a Next.js single-page application.
The classification is not offered there as a downloadable dataset; it is
embedded in the client bundle and exposed only through cascading form controls.

### 4.2 Extraction procedure

| Step | Detail |
|---|---|
| Accessed | 2026-08-04 |
| Build identifier | `52PfaK_7KF6HOivRToMUw` |
| Source artefact | `/_next/static/chunks/892-c054db6957d95213.js` |
| Method | Brace-matched extraction of the four webpack data modules (`{dominio:[…]}`), evaluated in an isolated context and serialised to JSON |
| Normalisation | Whitespace collapsed and trimmed; keys renamed to a stable schema (§5); no clinical string altered, reordered, added or removed |
| Result checksum | `assets/data.js` · SHA-256 `5af157089cbf4e18193635c3053af2642b6c2d66f43d1e887adc8ebea0565bc8` |

The composition and banding rules of §6 were recovered by reading the same
bundle's component logic, then independently re-derived and confirmed against
the running original.

### 4.3 Fidelity commitment

Clinical strings are reproduced **verbatim**. Where the source register
contains a defect, the defect is reproduced and documented rather than
repaired, because silently "fixing" a normative field would make this replica
disagree with the register it claims to mirror. Observed deviations are listed
in §7.4 and asserted by `tests/data-check.js`.

---

### 4.4 Second source: the ICF Core Sets

| Step | Detail |
|---|---|
| Source | <https://icf-core-sets.org/> — the ICF Research Branch's public form generator |
| Accessed | 2026-08-12 |
| Method | Sequential form POSTs to `page2.php` for each of the 90 Core Sets, in the Spanish and English editions; option rows parsed and normalised |
| Editions | `es` and `en` captured (`de` and `fr` also exist upstream; **there is no Portuguese edition**) |
| Extractor | [`tools/extract-coresets.js`](tools/extract-coresets.js) — re-runnable |
| Result checksum | `assets/coresets.js` · SHA-256 `80fff845fd0abae50a3814fdcefe448f5ea91b82cd0def5726591519835b7f82` |

Two independent cross-checks are built into the extractor and abort the run on
failure:

- **Composition invariance across editions.** A Core Set is the same research
  artefact whichever language renders it, so the 90 code lists captured in
  Spanish must equal those captured in English. They do, exactly.
- **Generic Set agreement.** The `(G)` markers the site sprinkles through every
  Core Set are produced independently of the Generic-7 Core Set's own
  membership list. Both resolve to the same seven categories
  (`b130 b152 b280 d230 d450 d455 d850`), matching the site's own footnote.

### 4.5 Three parsing traps in the Core Set data

Recorded because each one silently corrupts the capture rather than failing
loudly, and each was caught only by asserting an expected shape:

1. **Block ranges.** Rows such as `d810-d839 Educación` are ICF *block
   ranges*, not leaf categories. A naive `^[a-z]\d+` parser rejects them, and
   six Core Sets contain one.
2. **Chapter codes.** Rows such as `d7` and `e1` are ICF *chapters*. They do
   not appear in the master category catalogue at all, so a membership check
   against that catalogue flags them as dangling references when they are
   legitimate.
3. **Headings are not identifiable by wording.** Three real Core Sets begin
   with "Conjunto" and one real heading does not, so any text rule tuned to
   one misclassifies the other — and the wording changes per language anyway.
   The reliable signal is structural: a heading is always immediately preceded
   by an empty spacer `<option>`.

The editions also differ: the English master catalogue lists 1,461 categories
to Spanish's 1,424, the surplus being block-range rows Spanish omits. That is
an upstream difference and is preserved, not reconciled. What the extractor
*does* enforce is narrower and sufficient: every category actually referenced
by a Core Set must be titled in every captured edition (all 500 are).

## 5. Data model

`assets/data.js` defines a single global, `window.CBDF_DATA`:

```
CBDF_DATA
└── domains[4]
    ├── key         "saude" | "deficiencia" | "mobilidade" | "participacao"
    ├── label       display name (Portuguese, normative)
    ├── prefix      "S" | "D" | "M" | "P"
    └── entries[]              ← 36 total
        ├── cod     e.g. "D03"          (prefix + 2 digits)
        ├── titulo  clinical title
        ├── tipo    assessment type, e.g. "risco", "funcional"
        ├── status[]                    ← ≥1 per entry
        │   ├── cod     2 digits
        │   ├── titulo
        │   └── qual[]?  optional descriptive status qualifier
        └── blocos[4]                   ← exactly 4, ordered
            ├── label   the functional axis this block measures
            └── qual[]
                ├── c    one digit, from the ICF scale
                ├── d    description
                └── sub[]?  optional sub-qualifier, descriptive only
```

Two invariants carry most of the semantics and are enforced in testing:

- **exactly four blocks** per entry — the code's width is structural, not
  data-dependent;
- **`sub` never contributes a digit.** Sub-qualifiers refine the human-readable
  description while leaving the numeric code untouched. This asymmetry is
  inherited from the source and is easy to miss when reading the UI alone.

The qualifier alphabet is the ICF scale: `0` none · `1` mild · `2` moderate ·
`3` severe · `4` complete · `8` unspecified · `9` not applicable. No other digit
occurs in the corpus (asserted by `tests/data-check.js`).

---

## 6. Formal specification of the algorithms

### 6.1 Code composition

A CBDF code is the ordered concatenation of six segments joined by `.`:

```
code = A₁ "." A₂ "." B₁ "." B₂ "." B₃ "." B₄
```

| Segment | Source | Domain of values |
|---|---|---|
| `A₁` | entry code | `[SDMP]\d{2}` |
| `A₂` | selected status | `\d{2}` |
| `Bᵢ` | qualifier chosen in block *i* | `\d` |

A code is **emitted only when all six segments are bound**; partial states are
rendered with em-dash placeholders and are not exportable. The emitted form
always matches:

```
^[SDMP]\d{2}\.\d{2}\.\d\.\d\.\d\.\d$
```

The parallel human-readable description is

```
desc = title " — " statusTitle [" (" statusQual ")"]
       " | " b₁ [": " sub₁] " | " b₂ [": " sub₂]
       " | " b₃ [": " sub₃] " | " b₄ [": " sub₄]
```

yielding exactly five `" | "`-separated parts.

> **Deviation from the original, deliberate.** The reference implementation
> concatenates each sub-qualifier onto its block description with no separator,
> producing run-on strings (e.g. *"Moderada alteração das funções
> muscularesalteração de força"*). We insert `": "`. The numeric code — the
> normative artefact — is byte-identical; only the prose rendering differs.

### 6.2 Selection semantics

The form is a **strict cascade with downstream invalidation**. Let the decision
sequence be ⟨domain, A₁, A₂, B₁, B₂, B₃, B₄⟩. Choosing at position *i*:

1. clears every binding at positions > *i*;
2. re-derives the option sets for positions > *i* from the newly selected entry;
3. reveals position *i*+1 and hides everything beyond it.

This makes an internally inconsistent code unreachable through the UI: options
at a given position are always drawn from the entry actually selected upstream.
Submission additionally re-validates all six bindings and reports one message
per unbound field (T4 in §7).

### 6.3 Qualifier banding

Given a *no-impairment* anchor `n`, a *complete-impairment* anchor `c`, and a
direction flag `dir ∈ {D, I}`, let

```
lo = min(n, c)          hi = max(n, c)          span = hi − lo

t₀ = round(lo + 0.04 · span)
t₁ = round(lo + 0.24 · span)
t₂ = round(lo + 0.49 · span)
t₃ = floor(lo + 0.95 · span)
```

Then, for **direct** instruments (higher value = worse, e.g. a pain scale):

| Qualifier | Interval |
|---|---|
| Q0 | `[lo, t₀]` |
| Q1 | `[t₀+1, t₁]` |
| Q2 | `[t₁+1, t₂]` |
| Q3 | `[t₂+1, t₃]` |
| Q4 | `[t₃+1, hi]` |

and for **indirect** instruments (lower value = worse, e.g. MRC, Berg) the
assignment is reversed: Q0 takes `[t₃+1, hi]`, Q4 takes `[lo, t₀]`.

The bands are contiguous and exhaustive over `[lo, hi]`, so every integer score
maps to exactly one qualifier (verified over five instrument profiles and
exhaustively over the 57 discrete Berg scores).

**Worked example — Berg Balance Scale**, range 0–56, indirect
(`n = 56`, `c = 0`, `dir = I`): thresholds `t₀=2, t₁=13, t₂=27, t₃=53`, giving

| Q | Range | Reading |
|---|---|---|
| 0 | 54–56 | no impairment |
| 1 | 28–53 | mild |
| 2 | 14–27 | moderate |
| 3 | 3–13 | severe |
| 4 | 0–2 | complete |

A score of 45 therefore suggests **Q1**.

> The 4/24/49/95 % cut points are inherited from the reference implementation.
> They are an interpretive convention, **not** a psychometric equivalence and
> not evidence of validity — see §9.2.

### 6.4 Retrieval

Each entry is flattened into one searchable string (code, title, domain,
assessment type, all status titles, all block labels, all qualifier and
sub-qualifier descriptions). Queries are tokenised on whitespace and matched
**conjunctively** (every token must appear).

Matching uses a length-preserving fold: each character is lower-cased,
NFD-decomposed and stripped of combining marks *individually*, so the folded
string keeps a 1:1 index correspondence with the source. This is what allows
matches found on the folded text to be highlighted on the original, accents
intact — a naïve `normalize('NFD')` over the whole string changes its length
and breaks the offsets.

---

## 6b. The ICF Core Set forms

### 6b.1 What a Core Set is

An ICF Core Set is a short list of ICF categories selected by expert consensus
as the minimum sufficient description of functioning for a given condition or
context. It converts the ICF's ~1,400 categories into a workable instrument.
This build carries 90 of them across six families (musculoskeletal,
cardiopulmonary, neurological, neurodevelopmental/psychiatric, general, other),
ranging from 7 categories (the Generic Set) to 168.

### 6b.2 Building a form

The builder is a three-step pipeline:

```
select Core Sets  →  merge & adjust categories  →  rate and export
     (1..n)            union, de-duplicated           per-component scale
```

Selecting several Core Sets takes the **union** of their categories,
de-duplicated, ordered `b → s → d → e` then by code. Categories may be dropped,
restored, or added from the full 1,480-category catalogue.

### 6b.3 The qualifier scales — why they differ

This is the part of the module that most rewards precision. The reference form
uses a **different rating scale per ICF component**, and the differences are
clinically meaningful rather than cosmetic:

| Component | Ratings per category | Scale | Free-text prompt |
|---|---|---|---|
| `b` Body functions | 1 | `0 1 2 3 4 8 9` | problem |
| `s` Body structures | 1 | `0 1 2 3 4 8 9` | problem |
| `d` Activities & participation | **2** — Performance (D) and Capacity (C) | `0 1 2 3 4 8 9` each | problem |
| `e` Environmental factors | 1 | `+4 +3 +2 +1 0 1 2 3 4 8 9` | facilitator/barrier |

Two consequences follow, and both are asserted in T10:

- **Activities and Participation is rated twice.** The ICF separates
  *performance* (what the person does in their actual environment) from
  *capacity* (what they can do unassisted). Collapsing them to one rating
  destroys the distinction the component exists to record. Completion
  accounting therefore charges each `d` category two ratings, and the CSV gives
  Performance and Capacity their own columns.
- **Environmental factors are signed.** The same category can be a barrier or a
  facilitator; `+3` and `3` are opposite findings, not variants of one. A form
  offering only the unsigned scale cannot express half of what the component is
  for.

Every category additionally records up to four **sources of information**
(medical record, patient-reported questionnaire, clinical examination,
technical investigation) and a free-text note, matching the reference form.

### 6b.4 Language handling

The source publishes in Spanish, English, German and French — **not
Portuguese**. The interface follows the app's PT/ES/EN switch, but the ICF
category titles can only follow an edition that exists. Portuguese therefore
falls back to Spanish for category titles, and the interface says so in a
visible notice rather than leaving the user to infer it. Section headings,
prompts and scale labels *are* rendered in Portuguese, since those are
interface text rather than category identifiers.

## 7. Verification and validation

All numbers below are produced by executing the suites in this repository. No
figure in this document is asserted by hand.

### 7.1 How to reproduce

```bash
node tests/data-check.js
```

```bash
npx --yes serve -l 4321 . 
```

then open <http://localhost:4321/tests/>. (The browser suite reaches into the
application frame, which the `file://` origin policy forbids; it must be
served.)

### 7.2 What is tested

The browser suite drives the **real application** in a hidden iframe. It does
not mock the DOM and does not re-implement any logic under test — the
composition and banding functions it exercises are the ones the user runs.

| Group | Checks | What it establishes |
|---|---:|---|
| T1 Application boot | 4 | Data, API and all five routes initialise |
| T2 Dataset integrity | 4 | Structural invariants; totals; normalisation |
| T3 Code synthesis | 3 | **Exhaustive**: all 82 (code × status) pairs |
| T4 Progressive disclosure | 4 | Reveal order, downstream invalidation, rejection of incomplete input |
| T5 Qualifier calculator | 6 | Reference banding, contiguity, anchor orientation, total coverage |
| T6 Internationalisation | 6 | Key parity, resolution, round-trip stability, plural agreement, non-translation of clinical data |
| T7 Retrieval | 6 | Exact lookup, folding, conjunction, faceting, empty state, hand-off |
| T8 Collection & persistence | 2 | Add → persist → remove; post-filing reset |
| T9 Accessibility & structure | 4 | Labelling, dialog semantics, live regions, 375 px reflow |
| T10 ICF Core Set forms | 11 | Catalogue integrity, per-component scales, merge, completion accounting, export shape, language fallback |

### 7.3 Result

```
50 checks · 50 passed · 0 failed · ~0.8 s        (tests/index.html)
PASSED — every structural invariant holds        (tests/data-check.js)
```

Coverage highlights:

- **Code synthesis is exhaustive, not sampled.** Every code is driven against
  every one of its statuses — 82 combinations — and each is checked for shape,
  for segment-by-segment agreement with what was actually selected, for absence
  of `null`/`undefined` in the description, for the five-part description
  structure, and for global uniqueness. 91 block sub-qualifier chains and 8
  status-qualifier chains are exercised in the process.
- **The severity scale is checked for total coverage**, not just spot values:
  all 57 discrete Berg scores map to exactly one band.
- **The domain facets partition the corpus exactly** (10 + 10 + 9 + 7 = 36).
- **Every Core Set membership row resolves.** All 5,199 rows across 90 Core
  Sets reference a category that exists and is titled in both captured
  editions.
- **The per-component rating scales are asserted against the reference form's
  scales**, not against the module's own constants — including the two-row
  Performance/Capacity structure and the signed environmental scale.

### 7.4 Known upstream deviations, reproduced verbatim

| Entry | Field | Observation |
|---|---|---|
| `D10` | `tipo_avaliacao` | Empty string in the source register, where all 35 sibling entries carry a value |

This is a defect in the published data, not in extraction, and is reproduced
rather than repaired (§4.3). The interface degrades gracefully — the assessment
type is simply omitted from the label. `tests/data-check.js` carries it on an
explicit allow-list with justification, so it stays visible in every run
instead of being silently tolerated.

### 7.5 What has *not* been validated

No clinical validation, inter-rater reliability study, or usability evaluation
has been performed. The claims verified here are strictly about **conformance
of the implementation to the specification in §6** and to the source data. See
§9.

---

## 8. Software architecture

### 8.1 Layout

```
index.html                 markup; all five views; no framework
assets/styles.css          design system (§10)
assets/data.js             generated CBDF data — do not hand-edit
assets/coresets.js         generated ICF Core Set data — do not hand-edit
assets/i18n.js             interface strings, pt / es / en (§11)
assets/app.js              router, cascade, retrieval, calculator, persistence
assets/coresets-ui.js      the ICF Core Set form builder (§6b)
tests/index.html           browser suite runner
tests/suite.js             39 checks against the live application
tests/data-check.js        headless dataset integrity check (CI-friendly)
tools/build-inventory.js   regenerates docs/code-inventory.md
tools/extract-coresets.js  re-captures assets/coresets.js from the source
docs/code-inventory.md     Appendix A — generated
```

| File | Lines | Bytes |
|---|---:|---:|
| `index.html` | 420 | 20,759 |
| `assets/styles.css` | 797 | 27,345 |
| `assets/app.js` | 1,000 | 35,061 |
| `assets/i18n.js` | 367 | 24,973 |
| `assets/data.js` | 5 | 84,780 |
| `assets/coresets.js` | 7 | 248,920 |
| `assets/coresets-ui.js` | 510 | 20,131 |
| **Delivered payload** | | **484,235** |

### 8.2 Design decisions and their rationale

**No build step, no dependencies, no bundler.** The delivered artefact *is* the
source. A reviewer can read what the user runs, with no transpilation step to
audit. It also removes the dependency-rot failure mode that makes research
software unrunnable a few years after publication.

**Data embedded as a script, not fetched.** `data.js` assigns a global rather
than being loaded with `fetch()`. Consequently the application has **zero
network calls** and works from `file://`. This is a deliberate trade of ~85 kB
of parse-time payload for offline capability and archival longevity.

**State in one plain object.** The classifier's state is a single flat record
with an explicit `resetFrom(level)` operation implementing §6.2. Invalidation
is one function, in one place, rather than an emergent property of scattered
event handlers.

**Verification API.** `window.__cbdf` exposes `bands`, `code()`, `desc()` and
`stats` so the suite can assert on internal results without scraping rendered
text. It is a read-only observation surface, not a control channel.

**Feature modules attach, they are not wired in.** `coresets-ui.js` consumes a
deliberately small surface published by `app.js` (`window.CBDF_APP`:
translation, escaping, toasts, storage, string folding, current language and a
language-change hook). `app.js` has no knowledge of the Core Set module, so the
two can be reviewed — and broken — independently.

**Persistence is `localStorage`, scoped and namespaced** (`cbdf.group`,
`cbdf.lang`, `cbdf.suggestions`, `cbdf.icf`), and wrapped in try/catch so private-browsing
modes degrade instead of throwing. No cookies; no telemetry; no third-party
requests beyond an optional Google Fonts stylesheet, which fails soft to a
system font stack.

---

## 9. Limitations and threats to validity

### 9.1 Provenance and drift

The dataset is a point-in-time capture (build `52PfaK_7KF6HOivRToMUw`,
2026-08-04). The official register may be revised without notice, and this copy
carries no update mechanism. **The checksum in §4.2 identifies exactly what was
captured**; any claim made from this repository should cite that build, not
"the CBDF" in general. Re-extraction is required to track upstream revisions.

Extraction from a minified client bundle is inherently interpretive: variable
names were reconstructed from usage. The recovered *behaviour* was confirmed
against the running original, but we cannot exclude the existence of source
fields that the bundle does not expose.

### 9.2 The qualifier calculator is interpretive

The 4/24/49/95 % banding is a convention carried over from the reference
implementation. It is **not** derived from the psychometric properties of any
specific instrument, and applying it to an instrument whose scale is non-linear,
non-interval, or has established published cut-points may disagree with that
instrument's own validated interpretation. The tool is an aid to consistency,
not a source of validity. This warning is surfaced in the application itself,
not only here.

### 9.3 Contradictory calculator input is accepted

Orientation derives solely from the direction flag; the *labels* on the two
anchors are not cross-checked against it. Entering `no impairment = 0`,
`complete = 10` while selecting **indirect** is internally contradictory yet
silently accepted, and places Q0 at 10. This behaviour is inherited from the
reference implementation, is asserted explicitly in T5 so it cannot regress
unnoticed, and is a candidate for a future validation warning.

### 9.4 Sub-qualifiers are not recoverable from the code

Because sub-qualifiers contribute no digit (§5), two clinically distinct
findings can share a code and differ only in prose. A code alone is therefore
**lossy** with respect to the clinician's full selection. Any downstream system
storing only the six-segment code will lose that refinement. This is a property
of the classification, not of this implementation, but it has real consequences
for record design and deserves explicit statement.

### 9.5 The ICF Core Set forms carry no category definitions

The reference form prints each category's full ICF definition, with its
*Includes* and *Excludes* notes. This build deliberately reproduces **codes and
titles only**. Two reasons: the definitional text is the substantial
copyrightable core of the ICF (§13), and the builder is fully usable without
it. The consequence is real and should be stated plainly — a clinician who does
not already know a category's boundaries cannot resolve them inside this tool
and must consult the ICF itself. Adding definitions would be a licensing
decision, not a technical one.

Note also that the Core Set capture is a point-in-time snapshot with the same
drift exposure described in §9.1, under its own checksum (§4.4).

### 9.6 Scope of testing

Testing is single-engine (Chromium) and single-viewport-family. There is no
automated colour-contrast audit, no screen-reader transcript, and no keyboard
traversal test beyond programmatic labelling and dialog semantics. Accessibility
claims should be read as "structurally sound", not "WCAG-audited".

### 9.7 No clinical evaluation

See §7.5. Whether this interface improves coding accuracy, speed or agreement
relative to the official platform is an open empirical question and the natural
next study.

---

## 10. Design methodology

The visual system is **not** a copy of the official platform. It was derived
from a source teaching deck (`UMA CIF IA.pdf`, a lecture on the ICF and
physiotherapy assessment), and the derivation was mechanical rather than
impressionistic:

| Deck element | Interface consequence |
|---|---|
| Viridis progression through the patient-management flow diagram (amber → green → teal → blue → purple) | Domain encoding: one fixed hue per domain, applied to the code plate, step markers, cards, facets and result headers |
| Black title plate with yellow lettering (the "CIF" badge) | Brand mark and the emphasis device in the hero |
| Hard-edged rectangular flow boxes | Zero border-radius throughout; 2 px rules; offset solid shadows instead of blurred ones |
| Examination → evaluation → diagnosis/prognosis → intervention → outcomes | Rebuilt as a live diagram on the home view, situating the CBDF in the cycle |

Colour is used as **data encoding, never decoration** — hue always means
domain. The palette is applied through a single `--hue` custom property set by
a `data-domain` attribute, so a domain's identity propagates to every component
without per-component rules.

The signature element is the **code plate**: a monospaced six-segment display in
which each segment materialises in the domain's hue as it is bound, and unbound
segments render as em-dashes. It makes the composition grammar of §6.1 visible
while the user works, turning an abstract rule into direct feedback.

Typography pairs Archivo (variable, used at expanded widths for display) with
IBM Plex Mono for all codes; both degrade to system stacks offline.

> The deck itself is **not** redistributed with this repository — it is
> third-party teaching material, and the table above records everything drawn
> from it. Nothing in the running application depends on the file.

---

## 11. Internationalisation policy

The interface ships in **Portuguese (default), Spanish and English** — 149 keys
plus 19 rich-text blocks per language, at full parity (T6).

The governing rule is deliberate and clinically motivated:

> **Interface chrome is translated. Normative clinical content is not.**

Code titles, statuses, qualifiers, sub-qualifiers and assessment types remain in
Portuguese in every language. These strings *are* the classification as
published; a translated qualifier would be a different qualifier, and a user
who recorded `D03.00.1.2.3.4` from an English rendering could not be sure it
denoted what COFFITO defined. Consequently the search examples also stay
Portuguese in all three languages — that is what one actually types — and the
empty-result message in ES and EN says so explicitly, so the behaviour is not
mistaken for a fault.

Switching language updates `<html lang>`, the document title, all chrome, the
search placeholder and plural agreement, and is persisted. Round-trip
restoration is asserted (T6), including preservation of markup and outbound
links inside translated prose.

---

## 12. Installation, use, reproduction

### 12.1 Running the application

No installation. Open `index.html` in any modern browser.

To serve it instead:

```bash
npx --yes serve -l 4321 .
```

### 12.2 Using the classifier

1. **Choose a domain** — the clinical question you are answering (§3.3).
2. **Choose the code** — the body system or activity class.
3. **Choose the status** — the kinetic-functional situation.
4. **Answer the four function blocks.** Each appears once the previous is
   answered; a sub-qualifier appears when the chosen qualifier has one.
5. **Generate.** The code and its description are emitted together.
6. **Add to the consultation group** to accumulate several codes for one
   patient, then copy, export as CSV, or print.

The right-hand plate shows the code assembling live, with a legend naming the
axis each segment encodes.

### 12.3 Using the calculator

Open it from the floating button. Enter the instrument's *no-impairment* value,
its *complete-impairment* value, and the score obtained; choose **direct** if a
higher score is worse, **indirect** if a lower score is worse. The suggested
qualifier is highlighted in the band table. Read §9.2 before relying on it.

### 12.4 Building an ICF documentation form

1. Open **Formulários CIF**.
2. **Choose one or more Core Sets.** Search by condition; the count beside each
   is its number of categories. Adding the Generic Set is offered as a
   recommendation, matching the source's own advice.
3. **Review the merged list.** Drop categories you will not rate, restore them,
   or add any of the 1,480 ICF categories by code or word.
4. **Rate each category.** Body functions and structures take one rating;
   Activities and Participation take two (Performance and Capacity);
   environmental factors take a signed rating where `+` marks a facilitator.
   Record sources of information and a note per category.
5. **Export** as CSV or print. Progress and every answer autosave, so the form
   survives a reload.

### 12.5 Regenerating derived artefacts

```bash
node tools/build-inventory.js
```

Re-capturing the Core Sets from the source (~182 sequential requests, run
rarely and never as part of a build):

```bash
node tools/extract-coresets.js
```

`assets/data.js` is itself generated from the extraction described in §4.2 and
should not be hand-edited; edits there would break the fidelity claim of §4.3.

### 12.6 Deployment

The site is deployed on **Render** as a static site, configured by
[`render.yaml`](render.yaml) in the repository root. Connecting the repo as a
Blueprint is the whole setup; there is nothing to build and no runtime.

Three decisions in that file are load-bearing and are easy to get wrong:

- **No SPA catch-all rewrite.** Hash routing (`#/classificador`) means every
  path Render receives is a real file. The customary
  `rewrite /* → /index.html` would shadow `/tests/` and silently replace the
  verification suite with the application.
- **`buildCommand: node tests/data-check.js`.** There is nothing to compile, so
  the build slot is used as a gate instead: the dataset integrity checker exits
  non-zero on any structural violation, failing the deploy rather than
  publishing corrupted clinical data.
- **No far-future cache headers.** Asset filenames are not content-hashed, so a
  long `max-age` would strand users on a stale build. The whole site is ~484 kB,
  so revalidation costs little.

A Content-Security-Policy is served (`script-src 'self'`, no `unsafe-inline`
for scripts anywhere — the test-page runner lives in `tests/runner.js` for
exactly this reason). It was validated by serving the site behind the real
headers and re-running the full suite: 50/50 with no console violations.

Any static host works equally well — the app makes no server requests. For
archival purposes, note that a Render URL is not a citable artefact: §15
assumes a DOI minted from a tagged release (Zenodo or Software Heritage), which
is independent of where the site happens to be hosted.

---

## 13. Ethical and legal considerations

**This is an independent, unaffiliated reconstruction.** It is not endorsed by,
affiliated with, or approved by COFFITO. For any official, regulatory or
billing purpose, consult <https://cbdf.coffito.gov.br/>.

**Rights in the classifications.** Two distinct rights holders are involved,
and neither has cleared redistribution:

- The **CBDF** is a normative instrument published by COFFITO, a Brazilian
  federal professional council.
- The **ICF** is published by the **World Health Organization**, and the **ICF
  Core Sets** are the research output of the **ICF Research Branch**. The
  category codes and titles reproduced here, and the Core Set compositions, are
  theirs.

This repository reproduces both for educational and research purposes.
Redistribution rights have **not** been formally cleared for either.

To keep the exposure as small as the tool allows, the ICF category
*definitions* — the bulk of the copyrightable text — are deliberately **not**
reproduced (§9.5). Only codes, titles and Core Set membership are carried.

> **Action required before publication.** Authors intending to publish or
> redistribute this work should (a) confirm the licensing status of the CBDF
> content with COFFITO, (b) confirm the terms on which ICF and ICF Core Set
> content may be redistributed with the WHO and the ICF Research Branch, and
> (c) license the *software* in this repository separately from the *data* it
> carries. A common and defensible arrangement is
> a permissive licence (e.g. MIT) covering the code, with the clinical dataset
> retained under its original terms and attributed to COFFITO. **No licence file
> is included here deliberately** — that choice is the authors' to make, with
> the rights position understood, not one to inherit by default.

**No personal data.** The application collects nothing, transmits nothing, and
has no analytics or third-party endpoints. Everything a user enters stays in
their own browser's `localStorage` and can be cleared from the interface. This
places the tool outside the scope of data-protection review, and no patient
data should be entered into a browser profile shared with others regardless.

**Not a medical device.** The software supports the recording of a clinical
judgement; it does not make one. The qualifier calculator in particular is
explicitly interpretive (§9.2).

---

## 14. Related work

- **WHO ICF** — the conceptual parent; supplies the qualifier scale and the
  capacity/performance distinction (§3.1).
- **COFFITO CBDF platform** — the reference implementation from which the data
  and rules were recovered (§4).
- **RBPF** — the procedures counterpart; the intervention side of the same
  workflow (§3.2).
- **ICF Core Sets / ICF Research Branch** — the condition-specific category
  selections and the documentation-form generator reconstructed in §6b.
- **ICD / ICHI** — WHO classifications of disease and interventions; the CBDF
  is complementary, describing function rather than pathology.

The distinguishing contribution here is not a new classification but an open,
inspectable, verified *implementation* of an existing one, together with the
first written specification of its composition grammar (§6).

---

## 15. How to cite

Please cite both the software and the underlying classification.

```bibtex
@software{cbdf_reimplementation,
  title  = {An open, offline-first reimplementation of the Brazilian
            Classification of Physiotherapy Diagnoses (CBDF-1)},
  year   = {2026},
  note   = {Research prototype. CBDF data extracted from the COFFITO CBDF
            platform, build 52PfaK\_7KF6HOivRToMUw, accessed 2026-08-04
            (SHA-256 5af157089cbf4e18193635c3053af2642b6c2d66f43d1e887adc8ebea0565bc8).
            ICF Core Set data extracted from icf-core-sets.org, accessed
            2026-08-12 (SHA-256
            80fff845fd0abae50a3814fdcefe448f5ea91b82cd0def5726591519835b7f82).},
  url    = {https://cbdf.coffito.gov.br/}
}
```

> Fill in `author`, `version`, `publisher`/`doi` and the repository `url` before
> submission. If archiving for a DOI (Zenodo, Software Heritage), archive the
> commit that produced the checksum above so the data claim stays verifiable.

**Underlying classifications:**

- Conselho Federal de Fisioterapia e Terapia Ocupacional (COFFITO).
  *Classificação Brasileira de Diagnósticos Fisioterapêuticos* (CBDF),
  Resolução nº 555/2022; first update, CBDF-1, 2025.
- World Health Organization. *International Classification of Functioning,
  Disability and Health* (ICF). Geneva: WHO, 2001.
- ICF Research Branch. *ICF Core Sets.* <https://icf-core-sets.org/>

---

## 16. Glossary

| Term | Meaning |
|---|---|
| **CBDF** | Classificação Brasileira de Diagnósticos Fisioterapêuticos |
| **CBDF-1** | The 2025 first update to the classification |
| **COFFITO** | Conselho Federal de Fisioterapia e Terapia Ocupacional — Brazil's federal council for physiotherapy and occupational therapy |
| **RBPF** | Referencial Brasileiro de Procedimentos Fisioterapêuticos — the procedures counterpart |
| **ICF / CIF** | International Classification of Functioning, Disability and Health |
| **Domain** | One of the four top-level axes (S, D, M, P) |
| **Status** | The kinetic-functional situation, the code's second segment |
| **Block** | One of the four functional axes forming the code's last four segments |
| **Qualifier** | The digit recording severity on a block, per the ICF scale |
| **Sub-qualifier** | A descriptive refinement of a qualifier; contributes no digit |
| **Direct / indirect** | Whether an instrument's higher or lower value indicates the problem |
| **ICF Core Set** | A consensus-selected shortlist of ICF categories covering a condition or context |
| **Generic Set** | The seven ICF categories applicable across all conditions, marked `(G)` |
| **Component** | One of the ICF's four axes: body functions (b), body structures (s), activities and participation (d), environmental factors (e) |
| **Performance / Capacity** | The two ratings an Activities and Participation category takes: what the person does in their own environment, and what they can do unassisted |
| **Facilitator / barrier** | The signed rating an environmental factor takes; `+n` is a facilitator, `n` a barrier |
