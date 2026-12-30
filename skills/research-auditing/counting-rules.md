# How the research badge is counted

A script counts the badge from a report, its numbered rows, and an audit by someone who did not do the research. The auditor judges what a source is, what it is worth and what disagrees; the script does the rest and judges nothing. The badge is scored against the questions the notes list, else those the auditor draws from the question, not against all knowledge.

## The four signals

| Signal | Means | Values |
| --- | --- | --- |
| Letter | quality of the sources (one source alone does not lower it) | A, B, C, D, F |
| Colour | agreement between sources | green, gray, amber, red |
| Fill of the dial | completeness: further independent sources found nothing new | 0 to 99% |
| Thickness of the coloured band | number of independent sources | none, or 12 up to 40 |

Badge line: `Research badge: <letter> (<quality>) · <colour> (<agreement>) · <fill>% complete`. Without a record of the run it ends with ` · completeness estimated`; searches then come from the notes' `Search` lines, order from them and then the rows, and with no `Search` line no question is above 50%. Thickness shows only in the picture.

## Terms

- **Row**: one numbered fact with its address. Its **result** is found (the quote is on the page and, where a source checker looked, says the fact), not found, not opened, or no quote (page opened, but the row has no words of it).
- **Claim**: one fact the report uses, with the rows that state it. It belongs to one question. It is **key** (see the KEY rule below) or **minor**.
- **Essential** question: weight 2. **Supporting** question: weight 1.
- **Origin**: who a page's fact comes from. **Independent** sources have different origins. Two or more of them **corroborate** a claim.
- **Conflict**: a row speaks against a claim. It is **open** until it is settled. The colour shows the **agreement**.
- **Record**: the log the research tools wrote. **Notes**: what the researcher says about its work. Notes never show that a page was opened or a quote found.

| Tier | Kind of source | Points |
| --- | --- | --- |
| 1 | primary: paper in a scientific journal (review articles too), official documentation, standard, original data, direct measurement | 4 |
| 2 | reputable secondary: textbook, established reference work or news outlet, an expert's review outside journals, a preprint no journal has printed yet | 3 |
| 3 | unvetted: blog, forum, vendor marketing, anonymous page | 2 |
| 4 | no source: model memory, assumption | 0 |

## Letter

1. A claim's points are those of its best source: the best tier among its rows whose page was opened and whose quote is not missing from it. A page given two tiers gets the weaker one.
2. A row without the page's own words, or with a quote under 8 characters, counts for the letter only, with the one exception at the end of this rule. It confirms nothing. The same holds for a quote found in part, also one that `...` cuts into a part under 12 signs, which is too short to be looked for. If a claim has no row with its quote found, one of them, the one of the weakest tier, stands for it in fill and thickness.
3. A claim that no row carries gets 0 points and still counts, also a fact that `Answer:` states without any row (`rows none`).
4. Average the points over all claims. Key claims count twice.

Average 3.5 or more: **A** (High quality). 2.75 or more: **B** (Good quality). 2.0 or more: **C** (Fair quality). 1.0 or more: **D** (Low quality). Below 1.0, or no claim: **F** (Poor quality).

## Colour

The first rule that fits wins.

| Condition | Colour | Reads |
| --- | --- | --- |
| a key claim is in open conflict, or more than 25% of all claims are in open conflict | red `#B4381C` | Low agreement |
| any other open conflict | amber `#E09A1A` | Mixed agreement |
| no open conflict, and at least 80% of the key claims are corroborated (at least one key claim) | green `#0F6E5A` | High agreement |
| anything else | gray `#5B635F` | One source (exactly one origin over all claims), else Not confirmed |

### The conflict rule

The auditor works by this rule:

- KEY: write the direct answer to the whole question in one sentence. A claim is key only if that sentence would have to change if the claim were wrong; at least one is. Everything else is minor: background, detail, method, history, a side question.
- CONFLICT: only between two rows that speak of the same thing: same quantity, place, period and group. If their words show that they measure or mean different things, there is no conflict, even when the figures differ. A tier 3 page alone does not contradict a tier 1 or 2 source. A better page does contradict a claim that rests on tier 3 pages only: write the X line on that claim. A mistake or a gap in the answer itself is no conflict between sources, and neither is anything the writer could not find out, could not check or left open himself.
- Two figures for the same thing: a conflict if the gap is larger than both stated uncertainties added together. If one of them states no uncertainty: a conflict only if the gap is more than a tenth of the smaller figure. A range, a bound ("over 10") or an "about" figure: only if the other one cannot fit it.
- A year, a name, an exact count, a cause, a yes or no: a conflict if both cannot be true.
- Rival answers: rows that back different answers to the same question (one cause and another cause, for and against) are a conflict, also when each is worded with caution ("may", "probably", "a candidate") and also when the answer itself calls the matter open or names one of them only as the leading one.
- A row that only says that the matter is debated, unknown or not settled is a conflict with a claim that gives one answer as settled. A claim that says itself that the matter is open is confirmed by such a row, and one that only names the leading explanation is not contradicted by it.
- Settled, so no conflict: a page in the rows shows that one side is wrong or outdated, or that they measure different things. A clearly newer figure of the same origin replaces the older one.
- A second origin counts only if it is in the rows and states the fact itself.

### What the script does with it

- A range, bound or "about" figure: the other must not fit it **and** the gap must be more than a tenth of the smaller figure.
- A tier 3 page alone does not contradict a tier 1 or 2 page; a better page does contradict a tier 3 one. A conflict between a tier 3 row and a tier 1 or 2 row hits the claim that rests on the tier 3 row and not on the better one, whichever of the two the X line names; if several claims do, the named one, else a key claim, else the lowest number. If none does, it is no conflict. Two rows that cite the same page are none.
- An open dispute must quote words of a row, and those words or the row's quote must speak of a dispute. The two limits above do not apply to it.
- `X none, rows 1 4: <why>` answers a disagreement the report names under `Conflicts:` without counting it. A named one with no answer (an X line or this) is a point to correct.
- `E "<words>": row 4 <what it says>` names a sentence of the report that says more than its row. It is told to the reader and changes nothing in the badge.
- `A1 open: "<words>"` says that the report itself does not answer A1: that question is 0% complete.
- It does not check "same thing", "newer figure" or what the question is about. That is the auditor's judgement.
- An "against" written on a claim line itself counts unchecked. A contradicting row needs an opened page with the quote not missing from it. The quote need not be confirmed.
- Settling: a tier 1 or 2 row must show why (tier 3 only if both sides are tier 3 too), with its quote found, and the reason must not say the matter is open. Every counted conflict of that claim must be settled. An "against" on a claim line cannot be settled this way. The settling row confirms nothing. A settled conflict no longer colours the badge. It still counts for fill and thickness.

## Fill

Each question is counted on its own, from the rows of its claims, in the order the pages were first read. A **dry source** comes after the first supported claim, has a new origin, was found by a search of its own, and only repeats claims already supported. A source that adds a claim or speaks against one sets the count back to 0. A question with no sourced claim is 0% complete. So is a question that the report itself calls open, whatever claims stand under it; a question answered in part counts as usual. Of several reports on one topic, the last one that lists the question says whether it is open. With *d* dry sources it is 1 − 0.5^(d+1): 50% with none, then 75%, 87.5%, 93.8%.

Fill is the weighted average over the questions, rounded down. It never shows more than 99%. The same search words in any order are one search. Pages that no search listed share one search.

## Thickness

n is the number of origins with a counted row for or against any claim. Width = 40 − 28 × 0.5^(n−1): 0 sources none, then 12, 26, 33, 36.5, 38.3, never past 40.

## When pages are one source

| Case | Rule |
| --- | --- |
| same name | the origin is a person, an organisation, or a paper's number. A paper's origin is its first author, so two papers of one first author are one |
| one organisation, two names | joined when one name is the other with more words behind it ("NOAA", "NOAA Global Monitoring Laboratory"), or before it if they end in "of" or the shorter name is a single word; or a surname fits an initial or first name. Common words alone join nothing. By name, an abbreviation and the full name stay two |
| bare surname | it joins every fuller form, so it can join two people with that surname |
| same site | one source, except sites with many authors (journals, big publishers, preprint, code, forum and social sites) |
| same document or wording | same DOI, arXiv number or PMC number; or quotes of two rows share 8 words in a row (16 characters in scripts without spaces) |
| copy | page has the fact from another ("S3 from S2"). A chain is one source. Noted for each claim |
| circle | pages that only cite each other are no source. A contradicting one is dropped only if all pages on the circle were opened |
| unknown origin | all unknown pages are one source. Beside any named source they add none. A name that is not in the report or the page notes is unknown. If two unknown pages share a site with two different named sources, those two count as one |

## What counts for nothing

A page not opened; a quote not on its page; a page in no row, also one the notes call left out; further unconfirmed rows, except for the letter; a conflict line that fails the checks above. A further page of one origin adds no voice, but its tier can still raise a claim's points. A row without an address is no source: 0 points, but it does not stop a badge, unless it is the row that contradicts a claim. Exception: "calculated from rows 1 and 2" speaks with the voice of the weakest page it rests on and confirms nothing.

## No badge

The line reads `Research badge: none (<reason>)`.

| Reason | When |
| --- | --- |
| no question was given | no question |
| the report could not be read | missing, unreadable or empty |
| the report states no fact to check | no fact |
| a row number stands twice in the report | two rows with the same number |
| nobody has checked its sources | addresses, but no row has a result; nobody could open pages, or nobody was asked to |
| the check of the pages did not finish | no readable rows report came back |
| no cited page could be opened | none of the addresses opened |
| no independent auditor has looked at its sources | no audit |
| a source that contradicts the report could not be confirmed | a contradicting row was not opened or is not on its page |
| its list of sources is not complete | points to correct remain after the last round: a disagreement the report names without an answer; no question; no key claim; a row in no claim, or with an address the audit gives no tier and origin; an unknown row, claim or question; a line of the audit file that may hide a claim or conflict and cannot be read |
| an earlier report has no audit | going deeper only: an earlier audit file is missing, unreadable or was never counted. Whether an earlier report or audit was changed afterwards is not checked |
| the counting script could not run | the script or the picture failed |

Going deeper counts all reports together. An earlier conflict stays until a settling line names its page again.

## What the badge cannot see

`SKILL.md` has the list. More on figures: without error margins, a gap under a tenth (73 against 67) goes unseen, also for percentages near 100 and very large figures; a 95% and a 68% margin are treated alike.

## Worked example

Questions: A1 (essential) How long is the North Bridge? A2 (supporting) When did it open?

| Row | Fact | Page | Tier |
| --- | --- | --- | --- |
| 1 | 1,280 m long | city works office | 1 |
| 2, 3 | 1,280 m long; opened 1937 | history magazine, from its own archive | 2 |
| 4 | 1,280 m long, taken from the works office | fan blog | 3 |
| 5 | 1,280 m long | newspaper's own survey | 2 |

All quotes are found, the wording differs, and each page had its own search. C1 (A1, key) has rows 1, 2, 4, 5. C2 (A2, minor) has row 3.

- **Letter:** (2×4 + 1×3) ÷ 3 = 3.67, so A.
- **Colour:** no conflict, and the one key claim has three origins (the blog is a copy), so green.
- **Fill:** A1 has two dry sources (magazine, newspaper): 87.5%. A2 has none: 50%. (2×87.5 + 1×50) ÷ 3 = 75%.
- **Thickness:** 3 origins, so 33.

`Research badge: A (high quality) · green (high agreement) · 75% complete`

- If the newspaper also said "opened 1939": one of two claims is in conflict, more than 25%, so **red**, although the claim is minor. Letter, fill and thickness stay.
- If row 3's quote were not on its page: C2 gets 0 points and A2 0%. Result: **C, green, 58%**.
