# Chronicle

Chronicle turns one company's filings into a story that a business owner can follow: what happened each year, how revenue and profit changed, and which figures need a second look.

It is a static website. You open a JSON file of filings, and the page reads it, checks it and builds the story inside your browser.

**Live demo:** https://chronicalproject-site.vercel.app/

Go straight to an example (both companies and all their figures are made up):

- [Tarangini Packaging](https://chronicalproject-site.vercel.app/?company=tarangini-packaging)
- [Coral Bay Logistics](https://chronicalproject-site.vercel.app/?company=coral-bay-logistics)

## Contents

- [What it does](#what-it-does)
- [Run it locally](#run-it-locally)
- [The filings file](#the-filings-file)
- [How figures are checked](#how-figures-are-checked)
- [Project structure](#project-structure)
- [Tests](#tests)
- [Deployment](#deployment)
- [Privacy](#privacy)
- [Limitations](#limitations)
- [Credits and licences](#credits-and-licences)

## What it does

- **Tells the story by year.** Years are grouped into chapters such as "Early growth", "A setback" and "Recovery", based on the figures in the file.
- **Charts revenue and profit.** Story view follows the chapters as you scroll. Explore view lets you pick a year and compare it with another.
- **Shows people and money.** Directors, share issues and loans appear on a timeline.
- **Explains its doubts.** "Behind the Numbers" lists duplicates, conflicts, revisions, missing years and unreadable entries, with what was filed and what was done about it.
- **Links back to the filings.** You can open the original records behind a finding or a year.
- **Makes a PDF report.** The report is built in the browser from the same story. It supports Hindi (Devanagari) text.
- **Handles bad input.** Empty, broken, oversized and unsupported files each get their own explanation.

The sentences come from fixed rules in the code. The site does not use AI to write them, and it does not make forecasts.

## Run it locally

You need [Node.js](https://nodejs.org/). Version 21 or later is needed to run the tests, and the project was last checked on version 24.

```bash
git clone https://github.com/y-mohitha/chronical_project.git
cd chronical_project
npm start
```

Then open http://localhost:4180.

There is no build step. You don't need `npm install` to run the site or its tests, because the browser libraries are already in `site/vendor`. The packages in `package.json` are the sources for some of those libraries and fonts.

## The filings file

Chronicle reads one company per `.json` file, up to 5 MB. The easiest way to start is to copy [`site/data/sample-filings.json`](site/data/sample-filings.json) and replace its entries.

```json
{
  "company": "Your Company Private Limited",
  "industry": "Manufacturing",
  "filings": [
    {
      "id": "1",
      "form": "Incorporation",
      "filed": "2022-06-15",
      "directors": ["First Director", "Second Director"],
      "capital_inr": 100000
    },
    {
      "id": "2",
      "form": "Accounts",
      "filed": "2023-10-28",
      "financial_year": "2022-23",
      "unit": "lakhs",
      "revenue": 40,
      "profit": -2
    }
  ]
}
```

| Top-level field | Purpose |
|---|---|
| `filings` | Required. The list of filings. |
| `company` | The company's name. Without it, the page says "Unnamed company". |
| `industry` | Optional. Helps choose the background photograph. |
| `note` | Optional. A note about the file. |

### Forms it understands

Every filing needs a `form`. An `id` is recommended, because it is used to spot duplicates and to name the source of a figure.

| `form` | Fields used |
|---|---|
| `Accounts` | `financial_year`, `unit`, `revenue`, `profit` (all required) |
| `Incorporation` | `directors`, `capital_inr` |
| `Annual return` | `shareholders` |
| `Share allotment` | `shares`, `raised_inr` |
| `Loan registered`, `Loan repaid` | `lender`, `amount_inr` |
| `Director joined`, `Director left` | `name` |

Any other form is listed as an event under the name given in the file.

### Formats

- **Dates (`filed`):** `YYYY-MM-DD` is best. `YYYY/MM/DD` and day-first dates such as `29/10/2019` also work. Every filing except accounts needs a readable date.
- **Financial years:** April to March, written like `2023-24`.
- **Units:** rupees, thousands, lakhs, millions or crores. Everything is converted to rupees.
- **Losses:** `-2`, or `"(2)"` in brackets.

A set of accounts can show that it replaces an earlier one by naming that filing's `id` in `supersedes`, `replaces`, `revises` or `amends`, or by being marked as revised, for example with `"revised": true`.

## How figures are checked

Each year of accounts gets one status. Only **Accepted** and **Revised** years count towards growth, margins and conclusions.

| Status | Meaning | Used? |
|---|---|---|
| Accepted | One clear set of accounts | Yes |
| Revised | A newer set shows that it replaces the first | Yes |
| Under Review | The filings disagree or look wrong | No |
| Excluded | It can't be right, or something replaces it | No |
| Unavailable | Not in the file, or can't be read | No, left blank |

The main rules:

- **Conflicts are not settled by guesswork.** If two sets of accounts disagree and neither shows that it replaces the other, the year goes under review. Being filed later is not treated as proof.
- **A suspected wrong unit is flagged, not corrected.** The page can show what the figure would be in another unit, but doesn't use it.
- **Exact copies count once.**
- **Missing years stay blank**, and no yearly growth figure is worked out across the gap.
- **Unusual is not the same as invalid.** Losses, zero revenue and large amounts are allowed. Figures larger than any company has reported need more evidence.

These are checks on the file itself. Chronicle does not compare it with any official register.

## Project structure

```text
.
├── site/                 The website (this is what gets deployed)
│   ├── index.html
│   ├── css/              Design tokens and styles
│   ├── js/
│   │   ├── app.js        Page rendering, navigation and shared state
│   │   ├── read.js       Reads the JSON, dates, years, units and numbers
│   │   ├── validate.js   Decides the status of each record and year
│   │   ├── story.js      Builds years, events, findings and sentences
│   │   ├── chronicle.js  Cover line, chapters and conclusions
│   │   ├── bigger.js     Works out the closing insights
│   │   ├── bento.js      Displays the closing insights
│   │   ├── chart.js      Draws the SVG chart
│   │   ├── motion.js     Animation, with a reduced-motion fallback
│   │   ├── welcome.js    Welcome page, file drop and empty states
│   │   ├── scenes.js     Photographs and their credits
│   │   ├── report.js     PDF report
│   │   └── hindi.js      Hindi text in the PDF
│   ├── data/             Example companies, sample file and difficult test files
│   ├── fonts/  img/      Fonts and photographs, served with the site
│   └── vendor/           GSAP, ScrollTrigger and jsPDF
├── test/                 Automated tests
├── serve.cjs             Small local web server
├── designs/              Early design mock-ups
├── archive/site-v1/      The first version of the site
└── PLAN.md               The plan for the first version (partly out of date)
```

**Built with:** HTML, CSS and JavaScript modules with no framework, [GSAP](https://gsap.com/) with ScrollTrigger for animation, and [jsPDF](https://github.com/parallax/jsPDF) for the report.

## Tests

```bash
npm test
```

The 28 tests use Node's built-in test runner. They cover reading files, the checking rules, the wording of the story, both example companies, difficult inputs and Hindi line breaking. They test the logic, not the page in a browser.

The files in `site/data/tests` are an empty company, a broken file, a file with bad records and a very long history. `node test/make-samples.mjs` writes them again from the Tarangini example.

## Deployment

The site is plain static files, so any static host will do. Publish the `site` folder as the web root. No build command or environment variables are needed.

The live demo is hosted on Vercel.

## Privacy

- Your file is read in the browser tab. The site has no code that uploads it.
- Nothing is saved, so your file closes when you reload the page.
- The page loads its fonts, scripts and photographs from its own host, not from other services.

As with any website, the host may keep ordinary visit logs.

## Limitations

- It reads its own JSON format only. PDFs, spreadsheets and XBRL files won't open.
- It handles one company at a time.
- It is built for Indian filings: amounts are in rupees and financial years run April to March.
- The interface and the generated sentences are in English.
- In the PDF, scripts other than Latin and Devanagari, such as Tamil and Bengali, print as `?`.
- In Explore, the year buttons are narrow on small phones when a company has about ten years or more.
- It has been tested in Chrome, including at phone and tablet sizes. Safari and physical phones have not been tested.
- It needs JavaScript.

Chronicle helps people read filings. It is not an audit, and it is not financial or legal advice.

## Credits and licences

This repository has no licence file for its own code. Ask the owner before reusing it.

| Included work | Licence |
|---|---|
| GSAP and ScrollTrigger | [GSAP standard licence](https://gsap.com/standard-license) |
| jsPDF | MIT |
| Noto Sans and Noto Serif Devanagari | [SIL Open Font License 1.1](site/fonts/report/hindi-LICENSE.txt) |

The site also includes the Newsreader, Manrope and Inter fonts.

The photographs come from Wikimedia Commons and have been cropped and toned. They illustrate an industry and never show the company in the story.

| Used for | Photographer | Licence |
|---|---|---|
| Packaging: cover and closing | [Shixart1985](https://commons.wikimedia.org/wiki/File:Warehouse_filled_with_stacked_pallets_showcasing_efficient_space_usage_during_daytime_operations.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| Packaging: band; manufacturing: cover | [Work With Sounds](https://commons.wikimedia.org/wiki/File:PM-52_Dryer_section.JPG) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Packaging: detail | [Richard Wheeler (Zephyris)](https://commons.wikimedia.org/wiki/File:Corrugated_Cardboard.JPG) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Logistics: cover | [H. Zell](https://commons.wikimedia.org/wiki/File:Container-Terminal_Bremerhaven_02.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| Logistics: band and closing | [AgainErick](https://commons.wikimedia.org/wiki/File:Shipping_container_stacks_-_Port_of_Rotterdam_-_2014_-_5.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Logistics: detail | [Huhu Uet](https://commons.wikimedia.org/wiki/File:Container_Terminal_Tollerort_02.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Technology: cover | [The National Archives (UK)](https://commons.wikimedia.org/wiki/File:A_view_of_the_server_room_at_The_National_Archives.jpg) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) |
| Other industries: cover | [Dietmar Rabich](https://commons.wikimedia.org/wiki/File:M%C3%BCnster,_LVM,_B%C3%BCrogeb%C3%A4ude_--_2013_--_5149-51.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
