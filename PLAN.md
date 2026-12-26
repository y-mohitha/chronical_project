# Company story: build plan

## Goal
A business owner opens the page and, within a minute, can say how the company has done, what its latest figures are, and what to double-check. CAs and lawyers can trace every figure back to its filing.

**How we test that:** someone who hasn't seen the page looks for 60 seconds, then answers three questions. How big is the company now? When did it struggle? Which figure would you check?

## What we're working from
- `filings.json`: Tarangini Packaging, 19 records, 2016 to 2025.
- `CoralBayLogistics.json`: a second company in the same format with different problems. The page must work for both, so no company-specific text or warnings.
- filesure.in: Geist type, navy `#192839`, orchid `#a860b9` (and `#864d94` for text and buttons), white and pale orchid `#f6eff8`, small corner radii.
- Your earlier build: about 2,800 words over 17 laptop screens, in a blue and serif style unlike filesure.in. This plan drops its photos, PDF report, sidebar, unit switcher and closing scenes.

## Page, top to bottom
1. **Answer.** Company name, a one-sentence story, latest profit, and how many things need checking.
2. **Chart.** Revenue bars above profit and loss bars, one column per financial year. Corrected years are striped; missing years are dashed outlines.
3. **Year panel.** Choose a year or step through. Shows what happened, revenue, profit, any correction, and the filings behind it.
4. **Problems we found.** What was filed, what we show, why, and whether the reader still needs to check it. Open questions come first.
5. **Every year as a table.** For reading straight through, printing and screen readers.
6. **Open another file**, with both sample companies one tap away.

## Problems in the data and how we handle them
| Problem in Tarangini's filings | What we show | Reader must check? |
|---|---|---|
| 2023-24 accounts say 8.91 lakh, between years of 6.38 and 11.25 crore | ₹8.91 crore, striped and labelled "our reading", with the filed figure beside it | Yes |
| Loan repaid 30 Jun 2019, but registered 20 Jan 2020 | Repaid, date unclear. The filing number (S1190) falls between December 2022 and October 2023 filings, which hints at 2023 | Yes |
| No accounts for 2020-21 | Blank year; no growth figure across it | Yes |
| 2021-22 accounts filed twice: revenue 402.9 then 412.9 lakh, profit 31.5 then 29.8 | The set marked "Revised"; the first stays visible in the year's filings | No |
| S1081 appears twice, with the date written two ways | Counted once | No |
| Amounts in rupees, lakh and crore | Converted to one scale | No |
| One date written 29/10/2019 | Read as day/month/year | No |

Also mentioned, not flagged as an error: annual returns exist for only three years, so shareholder numbers between 2018 and 2023 are unknown.

**Coral Bay** has the same loan, gap, revision and duplicate problems, but its units look right. Its 2024-25 story also differs: sales rose 25% while profit fell 17%. The page must not claim a unit error or a "best year yet" there.

### Rule for a suspected wrong unit
Flag a year only if both revenue neighbours differ from it by more than 20 times in the same direction, **and** moving it by 100 times puts it within 3 times of both. With only one neighbour, warn but don't change the figure. Filing numbers are supporting evidence only: S1129 and S1130 are themselves out of date order.

## Empty, wrong and very long input
| Input | Result |
|---|---|
| No filings | Says so, explains why that can happen, offers another file or an example |
| Broken JSON or wrong file type | Names the line, keeps the last story open |
| Some bad records | Builds the story from the rest and lists what was left out and why |
| No accounts, only other filings | Year-by-year events without a chart |
| One year only | Figures and events, no growth claims |
| Unknown unit, text in a number field, impossible date | That record is set aside, never guessed |
| Very long names | Wrap in full, never cut off |
| More than 12 years | Latest 12 in the chart, a control for earlier years, all years in the table |
| Zero revenue, or losses every year | Chart scales correctly; no divide-by-zero margins |

## Build steps
1. **Reader.** Turn a file into clean years, events and problems. Tests cover both companies and every row above.
2. **Writer.** Turn clean years into the headline and year sentences by rule. Tests confirm that no sentence states something the filings don't.
3. **Page.** Build the chosen design at phone width first, then laptop.
4. **Input states.** Opening a file, both samples, and every state above.
5. **Quality check.** Widths from 320 to 1440 px, keyboard only, screen reader labels, colour contrast, 200% zoom, print, reduced motion.
6. **One-minute test** with two or three people, then fix what they missed.
7. **Publish** to a host you choose.

**How it's made:** a static page in plain HTML, CSS and JavaScript, with no framework. Files are read in the browser and never uploaded. Geist is served with the page.

## Left out on purpose
Stock photos, AI-written text, PDF export, dark mode, accounts and sign-in.
