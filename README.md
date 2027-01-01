# Canadian Cyber Incidents

A running list of cyberattacks, data breaches and ransomware claims affecting Canadian organizations since January 1, 2020, newest first, each linked to its source.

Live site: **https://canadiancyberincidents.com**

## What the site shows

- **Latest** (the home page): every item, newest first, grouped by month and day, with filters (all, confirmed, accidental leaks, leak-site claims) and a search box.
- **Search** (`/search/`, the magnifying glass at the top of every page): finds entries by any words in the organization, title, sector, province, group, month or type of data, plus matching group, sector, province, year and month pages. It ignores accents and capitals. The words stay in the address after the `#`, which browsers don't send to the site.
- **Years and months**: browse any year or month, with a bar chart of items per month.
- **Sectors**: 14 pages, such as `/sector/health/`, each with its incidents, leak-site claims, provinces and most active groups. Every item is on exactly one of them.
- **Incidents**: a page for each one, such as `/incident/pointclickcare-2026-12-25/`, with a timeline of its updates and further reports, its sources, and leak-site claims that may be about it.
- **Map**: a heat map of Canada, with figures for every province and territory.
- **Stats**: totals and charts by year, sector, province and ransomware group.
- **Leak groups**: a list of every group at `/groups/`, and a page for each one (such as `/groups/qilin/`) with its claims, dates, sectors and the reported incidents that name it. Groups we have researched also have a written profile: possible state ties, motives, targets, methods, history and open questions, with numbered sources. Group names across the site link to these pages.
- **If your data was exposed**: steps for each type of information, from official Canadian sources, with the incidents where it was involved (`/exposed/`).
- **Follow and download**: RSS feeds for everything, confirmed incidents, claims, each province and each sector (`/feeds/`), and spreadsheet and JSON files with both languages in them (`/data/`).
- **API** (`/api/`): a free, read-only API to search the incidents and claims from another program, in English and French, as JSON, Markdown or CSV. The page describes it and has a console to try it.
- **Submit a tip**: a form that opens the visitor's email app with a pre-filled tip.
- **Corrections**: the corrections policy, a form that opens a pre-filled email, and the public responses to claims found so far.
- **FAQ** and **Privacy** pages.

It works on phones, tablets and desktops, with light and dark modes.

## How to read the list

| Label | Meaning |
|---|---|
| Confirmed / reported | From the organization's own notice, a regulator or a news report. |
| Update | A significant new development in an incident already listed. |
| Further report | Another report of an incident already listed. |
| Affects Canadians | A foreign company's breach that reached people in Canada. |
| Gov. notice | A government statement. |
| Accidental / improper | Personal information exposed without a hack: sent or published by mistake, left open online, or shared without permission. Counted as confirmed. |
| Leak-site claim | A ransomware or extortion group says it attacked the organization. Claims can be exaggerated, outdated or false. They are not confirmed breaches. |

### How incidents are counted

Totals, charts, the map and rates count each incident once per organization. Entries with status `update` or `notice`, and entries with a `same_as` field, are shown in the lists but not counted. `same_as` marks another report of an incident already listed, and holds the date and organization of the entry that counts, exactly as written there: `"same_as": "2025-10-23 Freedom Mobile"`. The build stops if it matches no counted entry. When a supplier is breached, each affected organization counts; departments of one government count together.

Dates are the day an incident was discovered or first publicly reported, which can be well after the attack itself.

The list is not complete. Many incidents are never made public, and public leak-site trackers recorded few Canadian victims before 2023, so early years are under-counted. Anonymized victims ("Company #123") are left out.

## French

Every page exists in English and, under `/fr/`, in French. The link at the top right of each page ("Français" or "English", "FR" or "EN" on smaller screens) leads to the same page in the other language, as on Canada.ca. `tools/languages.json` turns the French site on or off. While it is off, the build script still puts the French pages together, so a mistake shows up, but doesn't write them.

- **Page text** is written in English in the code, marked with `` T`...` `` or, in the template, `{{...}}`. Its French is in `assets/fr.js`, one line per text. The build stops and lists any text that has no French.
- **Entries** in `incidents.json` carry their French beside the English:

| English field | French field |
|---|---|
| `title`, `summary` | `title_fr`, `summary_fr` |
| `facts.people`, `facts.other` | `people_fr`, `other_fr` (inside `facts`) |
| `response.note` | `note_fr` (inside `response`) |
| `coverage_note` | `coverage_note_fr` |

  An entry with `title_fr` needs French for all of its other fields that have text, or the build stops. An entry without it shows its English on the French site, marked as English for screen readers. Codes, dates, sector labels, statuses, organization names and source names are not translated in the data.
- **Group profiles** in French are in `profiles/fr/`, under the same file name (`profiles/fr/l-group.json` is the model). Only the text is translated. The fields, the `reviewed` date, the marks and levels, the number of rows, the source addresses and the `[[notes]]` have to match the English file, or the build stops. A group without one shows its English profile with a note. `node tools/next-french.mjs` lists the next ones to translate, those with the most Canadian claims first.

Terms and style: Canadian French, plain and neutral, with *vous*. Ransomware is *rançongiciel*, a leak-site claim is a *revendication*, a data breach is a *fuite de données*, a leak group is a *groupe d’extorsion*, phishing is *hameçonnage*, personal information is *renseignements personnels*, and email is *courriel*. Put a non-breaking space before a colon and a percent sign and inside « », and none before a question mark, an exclamation mark or a semicolon. Write *16 h 45*, *1er mai 2026* and *12 500*. Use an organization's own French name in a sentence when it has one, and leave quotes and titles of English sources in English.

## How it's built

The site is static files, with no build step on the host. Only the API runs code on the server:

| File | Purpose |
|---|---|
| `tools/template.html` | Layout and icons shared by every page. |
| `assets/views.js` | Turns the data into the HTML of each page and list. Used by the build script, and by the browser when someone filters or searches. |
| `assets/fr.js` | The French text of every page and list. |
| `fr/` | Generated: the French site, with the same pages, feeds and 404 page as the English one. Don't edit by hand. |
| `tools/languages.json` | Turns the French site on (`true`) or off (`false`). |
| `assets/app.js` | What runs in the browser: filters, search, the tip form, the map switch and the light/dark button. |
| `index.html`, `years/`, `year/`, `month/`, `province/`, `sectors/`, `sector/`, `incident/`, `search/`, `stats/`, `submit/`, `corrections/`, `faq/`, `privacy/`, `data/`, `feeds/`, `exposed/` | Generated: the pages. Don't edit by hand. |
| `feed.xml`, `feeds/*.xml`, `data/*.csv`, `data/canadian-cyber-incidents.json` | Generated: RSS feeds, spreadsheets and the JSON download. Don't edit by hand. |
| `data/history.json` | Generated: the fixed ID of every entry and the days it was added and last changed. Commit it with the rest of `data/`. It can't be made again from `incidents.json`, so never delete it. |
| `api/` | Generated: the page that describes the API. Don't edit by hand. |
| `tools/api.mjs`, `tools/worker.mjs` | The API itself, which runs on Cloudflare. The only code that runs on the server. |
| `tools/api.test.mjs` | Checks the API: `node tools/api.test.mjs`. Run it after changing `tools/api.mjs`. |
| `tools/api-page.mjs` | Writes the page about the API. |
| `tools/exports.mjs` | Writes the feeds, the spreadsheets, the JSON download and the pages about them. |
| `tools/history.mjs` | Gives new entries an ID and keeps `data/history.json` up to date. |
| `updated.json` | Generated: the "Last updated" text, so that not every page changes with every entry. |
| `assets/site.css` | Generated: the compiled styles. Don't edit by hand. |
| `tools/site.css` | The Tailwind CSS source for `assets/site.css`. |
| `incidents.json` | All the data: the one file to edit. The site's own search and filters also read it. People who want the data should use the files in `data/`. |
| `map/` | Generated: the map page, with its numbers. Don't edit by hand. |
| `groups/` | Generated: one subdirectory per leak group. Don't edit by hand. |
| `profiles/` | The written group profiles, one JSON file per group, named after its page, plus `figures.json` (generated: latest victim and listing counts). |
| `sitemap.xml`, `404.html` | Generated. Don't edit by hand. |
| `.well-known/` | Generated: `security.txt`, which says how to report a security problem with the site. The build script renews its expiry date about twice a year by itself. Commit it when it changes. |
| `_headers` | Security headers. The script hash in it is filled in by the build script. |
| `robots.txt` | Points search engines to the sitemap. |
| `favicon.*`, `apple-touch-icon.png`, `assets/share.png` | Site icons, and the picture shown when a link is shared. |
| `wrangler.jsonc`, `.assetsignore` | Cloudflare settings, including which addresses run the API, and the files it should not publish. |
| `tools/build-groups.mjs` | Writes every generated page and file above. |
| `tools/map.mjs` | Turns the data into the HTML of the map page. |
| `tools/provinces.json` | Province and territory outlines, simplified from [Natural Earth](https://www.naturalearthdata.com/) (public domain). |
| `tools/population.json` | Population of each province and territory, for the rates on the map page. |
| `tools/next-french.mjs` | Lists the group profiles that have no French version yet. |
| `tools/profile.mjs` | Turns a file in `profiles/` into the HTML of its page. |

Every page is complete HTML, so it can be read by search engines and without JavaScript. `incidents.json` is only downloaded when someone filters, searches or asks for earlier months. Links from before each view had its own page (`/#year-2026`, `/#province-ON` and so on) are redirected by the script at the top of the template.

After changing `incidents.json`, the template, `assets/views.js` or a profile, run this (Node 18 or later, nothing to install) and commit the result:

```sh
node tools/build-groups.mjs
```

Add `--check` to see whether anything is out of date. **The site does not show a new entry until this has been run.**

| Address | Page |
|---|---|
| `/` | The latest month or two, with a button for earlier ones |
| `/years/`, `/year/2026/`, `/month/2026-12/` | By date. A month without entries has no page |
| `/province/ontario/` | One for each province and territory |
| `/sectors/`, `/sector/health/` | By sector |
| `/incident/pointclickcare-2026-12-25/` | One per incident |
| `/map/`, `/search/`, `/stats/`, `/submit/`, `/corrections/`, `/faq/`, `/privacy/`, `/data/`, `/api/`, `/feeds/` | |
| `/groups/`, `/groups/qilin/` | Leak groups |

Months with fewer than three entries are marked `noindex` and left out of `sitemap.xml`. Pages carry [schema.org](https://schema.org) data: the home page describes the site and the dataset, the others their place in the site.

### API

`/api/v1/` is answered by `tools/worker.mjs`, a Cloudflare Worker that runs `tools/api.mjs`. Every other address is a plain file and never reaches it. The Worker holds a copy of `data/canadian-cyber-incidents.json`, packed in at each push, so the API is always as current as the site and needs no step of its own.

On Cloudflare's free plan, the API can answer 100,000 requests a day, each using at most 10 ms of processing. Past that it answers 429 until midnight UTC, and the pages keep working. Two rules in the Cloudflare dashboard, on canadiancyberincidents.com, also apply to addresses that start with `/api/v1/`: a rate limiting rule (10 requests every 10 seconds per IP address, then blocked for 10 seconds) and a configuration rule that turns off Browser Integrity Check, which would otherwise block the built-in downloaders of Python and Perl. Request logs are turned off in `wrangler.jsonc`, because the privacy page says searches are not kept.

People build on these addresses. Add fields and filters freely, but never rename or remove one in `v1`: make a `v2` beside it.

### Styles

Text uses the font built into each device (San Francisco, Segoe UI or Roboto), so there is no font to download.

Styles use Tailwind CSS, compiled ahead of time. After changing `tools/site.css`, or using a new class name in `tools/template.html`, `assets/app.js` or `assets/views.js`, run this and commit the result:

```sh
cd tools
npm install
npm run css
```

To add an icon, add its `<symbol>` to the list at the top of `<body>` in `tools/template.html`.

### Map page

`/map/` shades each province and territory by its number of confirmed and reported incidents, then lists figures for each one. Incidents without a province, and all leak-site claims, are left off the map.

The rates per 100,000 people divide every mapped incident since 2020 by the population in `tools/population.json`. Statistics Canada publishes new estimates every quarter ([Table 17-10-0009-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1710000901)); updating them once a year is enough. The build stops if the provinces and territories don't add up to the figure for Canada. A place with fewer than five incidents is shown in grey with an asterisk, because one more would change its rate a lot.

### Incident pages

Every incident has a page, at an address made from its organization and date. Two fields in `incidents.json` add other entries to it. Both hold the date and organization of the incident, exactly as written there, and the build stops if they match nothing:

- `same_as`, on another incident entry: an update, a notice or a further report of the same incident.
- `related`, on a leak-site claim: a claim against the same organization that may be about this incident.

If you correct the date or name of an incident, its address changes. To keep the old one, add `"id"` with the last part of the old address, such as `"id": "pointclickcare-2026-12-25"`, and correct the entries that point to it. Pages with only a headline are marked `noindex` and left out of `sitemap.xml`.

### Facts about an incident

`facts` on a main incident entry (not on updates) fills in the key facts on its page and puts it on the right pages under `/exposed/`:

```json
"facts": {"people": "About 60,000 people", "data": ["contact", "dob", "health"], "other": "donation history", "attack": "ransomware"}
```

Every part is optional. Leave out what the sources don't say: the page then shows "Not reported". An entry without `facts` has not been reviewed yet. If none of the sources can be opened, use `"facts": {"unread": true}` and nothing else: the page then shows no key facts, and the entry is not tried again. The codes for `data` and `attack` are listed in `assets/views.js`. Use `["none"]` only when the organization says no personal data was taken, or that it has found no evidence or indication that any was, even if its investigation is still under way; correct it if the organization later says otherwise. Use `unspecified` when it says only "personal information". What a criminal group claims to hold does not count.

The spreadsheet also has the number of people as plain numbers, `people_min` and `people_max`. The build script reads them from `people` when it gives one number of people ("About 60,000 people", "Up to 364 clients"). When the phrase has several, the script prints a note and leaves them empty: add `"people_count": [smallest, largest]` after `people_fr`, with `null` for an end that isn't known, such as `[19000, 19000]` for "About 18,500 residents and 500 staff members" or `[33800, null]` for "At least 30,000 employees and about 3,800 job applicants". When it changes, change `people` too. It counts people only, not accounts or records.

### Files to download

`data/incidents.csv` and `data/claims.csv` are written by the build script with the pages, and `/data/` describes every column. Both languages are in one file: French is in the columns whose names end in `_fr`. An entry's `id` never changes once given, unless the date or organization of an incident does, because that also changes its page address. `added` and `last_changed` are Toronto dates that the script sets by itself.

`data/canadian-cyber-incidents.json` has the same facts for programmers, written at the same time. Its parts are `about`, `codes` (every fixed code with its name in both languages), `incidents` and `claims`. Text is `{"en", "fr"}`, a fixed code is `{"code", "en", "fr"}`, and what isn't known is `null`. If a field is ever renamed or removed, raise `format_version` in `tools/exports.mjs`; adding one doesn't need it.

### Responses to claims

When an organization named in a leak-site claim has answered it in public, add `response` to the claim. The label, note and link appear beside the claim and on `/corrections/`:

```json
"response": {"status": "disputed", "note": "One short line in your own words.", "source": {"name": "Publisher", "url": "https://..."}}
```

`status` is `disputed`, `investigating`, `confirmed` or `false`. Use `false` only when the claim has been shown to be untrue, not just denied. The source must be public.

### Sector pages

Incidents and leak-site claims use different sector labels, so `SECTORS` in `assets/views.js` says which labels each page gathers. An entry with a label that is not listed there goes to "Other sectors", and the build script prints a note. Add the label to the right line, then run the script again.

### Group profiles

To add or correct a profile, edit `profiles/<name>.json` (copy `qilin.json` for a well-documented group, or `l-group.json` for one with little public information), then run the build script. `[[key]]` in the text becomes a numbered footnote to that entry in `sources`. The script stops if a footnote has no source, or a source is never used. Figures that change by themselves (latest victim, totals, Canadian claims) are filled in by the script, so leave them out of the text. To refresh the worldwide figures:

```sh
curl -sS -m 60 -o /tmp/groups.html https://www.ransomware.live/groups
node tools/update-figures.mjs /tmp/groups.html
node tools/build-groups.mjs
```

Rules for the text:

- Every statement about a group carries a source. Where nothing is known, say so; don't guess.
- Keep what a group says about itself apart from what others have confirmed.
- Don't name individuals who have not been charged, and never link to leaked data or leak sites.

### Data format

```json
{
  "updated": "2026-12-24",
  "last_added": "2026-12-24T18:09:24-05:00",
  "contact_email": "canadiancyberincidents@gmail.com",
  "coverage_note": "Text shown in the footer about coverage and its limits.",
  "incidents": [
    {
      "date": "2026-12-21",
      "org": "Canadian Blood Services",
      "title": "Short headline",
      "summary": "One short line, or an empty string",
      "sector": "Health",
      "province": "ON",
      "status": "confirmed",
      "sources": [{ "name": "Publisher", "url": "https://..." }]
    }
  ],
  "claims": [
    {
      "date": "2026-12-20",
      "org": "Victim name as posted",
      "group": "Akira",
      "sector": "Manufacturing",
      "status": "claimed",
      "sources": [{ "name": "ransomware.live", "url": "https://www.ransomware.live/..." }]
    }
  ]
}
```

Field rules:

- `updated`: the date the list was last checked (Toronto time).
- `last_added`: the date and time new entries were last added, in ISO 8601 with the Toronto UTC offset. The site shows this as "Last updated".
- `date`: `YYYY-MM-DD`. If only the month is known, use the 15th and add `"approx": 1`.
- `status` for incidents: `confirmed`, `affects`, `update`, `notice` or `accidental` (a confirmed exposure of personal information without a hack). Claims always use `claimed`.
- `sector` for incidents: one of Government, Municipal, Health, Education, Retail, Finance, Insurance, Telecom, Technology, Utilities, Energy, Manufacturing, Transportation, Media, Legal, Professional services, Justice, Social services, Non-profit, Hospitality, Agriculture, Construction, Mining, Politics or Other.
- `province`: two-letter code (`ON`, `QC`, `BC` …), or `""` for national or foreign organizations.
- `sources`: `https` links only, to the original article or official notice.
- Both arrays are kept sorted newest first.
- Titles and summaries are written in our own words, not copied from articles.

## Sources watched

Canadian Centre for Cyber Security, the Office of the Privacy Commissioner of Canada, provincial privacy regulators, company and municipal notices, SEC and SEDAR+ filings, ransomware.live, KonBriefing, DataBreaches.net, BleepingComputer, The Record, CBC, CTV, Global News, CityNews and regional outlets.

Reddit is watched for early leads only. Nothing is added from Reddit, or from a tip, unless a public source confirms it, and the entry always cites that source.

## Running it locally

Links and files use addresses that start at the site root, so open the site through a local web server rather than straight from disk:

```sh
git clone https://github.com/canadiancyberincidents/website.git
cd website
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Deployment

The site is hosted on Cloudflare (Workers static assets), connected to this repository:

- Settings: `wrangler.jsonc`
- Build command: (empty)

Every push to the main branch deploys automatically. Cloudflare Web Analytics is turned on for the project; it does not use cookies.

## Reporting an incident or a correction

- Use **Submit a tip** on the site, or email **canadiancyberincidents@gmail.com**.
- For a security problem with the website itself, email **security@canadiancyberincidents.com**.
- For a correction, include the organization, the date of the entry, what is wrong and, if possible, a public source showing the correct information.
- Please don't send passwords, stolen data or personal details about other people.

Pull requests that fix data are welcome too. Edit `incidents.json`, follow the field rules above, and include a public source for every change.

## Disclaimer

Being attacked, or being named by a criminal group, does not by itself mean an organization was careless or broke the law. This site does not publish stolen data or link to it. Linked articles belong to their publishers.

## License

- **The data** (`incidents.json` and the files in `data/`) is licensed under [Creative Commons Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/). You can use, change and share it, including commercially, if you name Canadian Cyber Incidents as the source, link to https://canadiancyberincidents.com/data/ and say if you changed anything.
- **Everything else** in this repository, such as the code, the pages and the group profiles, is licensed under the [GNU General Public License v3.0](LICENSE).

The linked articles belong to their publishers.
