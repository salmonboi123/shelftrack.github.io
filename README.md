# ShelfTrack Website

The project website for **ShelfTrack**, a smart pantry inventory device built by a team of six engineers for Stevens Institute of Technology Senior Design (CPE 423 / IDE 401), advised by Professor Bernard Yett.

**Live site:** https://salmonboi123.github.io/shelftrack.github.io/

ShelfTrack is a slim, tablet-sized device that sits next to your pantry. You scan an item's barcode and expiration date, and ShelfTrack warns you before food goes bad. It has no subscription and no account, and it keeps your data on the device.

## Pages

| Page | File | What's on it |
| --- | --- | --- |
| Team | `index.html` | Front and back renders of the case, plus the team and advisor |
| Mission | `mission.html` | The food waste problem, why ShelfTrack, who it's for, food safety |
| Product | `product.html` | How it works, features, design mockup, wiring diagram, specs, FAQ |
| Progress | `progress.html` | Live project schedule built from the team Gantt chart |
| Presentation | `presentation.html` | Embedded Fall design presentation video |

## How the Progress page stays up to date

`progress.js` loads the team's Gantt chart from Google Sheets (published with **File > Share > Publish to web**) every time someone opens the page. Edits to the sheet show up on the site without changing any code.

- The script reads each task's scheduled weeks from the **cell colors** in the sheet, and it reads the week dates from the row of date ranges (for example `9/14 - 9/18`).
- It marks each task as Complete, In progress or Upcoming by comparing those dates with today's date. It also shows the overall percent complete, what's next, and a countdown to the last milestone.
- **To update the schedule:** edit the Gantt chart. Add a task as a new row with a name in the first column, and shade its weeks with any non-white fill.
- **Keep the sheet published.** If it's unpublished, or the dates row is removed, the page shows a link to the sheet instead of the chart.
- The published sheet ID is set at the top of `progress.js`.

## Presentation video

`presentation.html` embeds the video from Google Drive. For visitors to see it, the Drive file must be shared as **Anyone with the link can view**. To use a different video, replace the file ID in both the `<iframe>` and the backup link.

## Images

All images are in `images/`:

| File | Source |
| --- | --- |
| `render-front.png`, `render-back.png` | SolidWorks renders of the case (Preliminary Design Review deck) |
| `mockup-views.png` | Front and side layout mockup |
| `wiring-diagram.png` | Power and Raspberry Pi wiring diagram (Preliminary Design Review deck) |

To add a team photo, put it in `images/` and replace the `Photo` placeholder on that member's card in `index.html` with an `<img class="avatar-img">` tag (an example is commented in the file).

## Project structure

```
index.html          Team page (home)
mission.html        Mission page
product.html        Product page
progress.html       Progress page
progress.js         Loads and draws the live Gantt schedule
presentation.html   Presentation video page
styles.css          Shared styles for every page
images/             Renders and diagrams
```

## Running locally

The site is plain HTML, CSS and JavaScript with no build step. Open any `.html` file in a browser, or serve the folder:

```
python3 -m http.server
```

Then visit http://localhost:8000. The Progress page needs an internet connection to load the Gantt chart.

## Deployment

GitHub Pages serves the `main` branch, so changes merged into `main` go live within a few minutes.

## Team

Alex Nemirovsky, Sofia Stoeckel, Maxwell Friedman, Kayla Celano, Miguel Hernandez and Riley Parker.
