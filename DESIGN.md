---
name: ShowUp
description: An event is a room seen from above. Chairs fill in, then people sit down.
colors:
  ink: "#131b2b"
  ink-raised: "#263349"
  soft: "#5a6367"
  line: "#e2e5e6"
  canvas: "#f6f7f7"
  white: "#ffffff"
  mine: "#d9330f"
  alert: "#b3261e"
  alert-tint: "#fdecea"
  warn: "#7a4b00"
  warn-tint: "#fff4da"
  floor: "#a9d5f2"
  stage: "#c6e4f7"
  chair: "#1e4668"
typography:
  display:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "min(4.625rem, 6.05vw)"
    fontWeight: 650
    lineHeight: 1.03
    letterSpacing: "-0.04em"
  display-phone:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "2.375rem"
    fontWeight: 650
    lineHeight: 1.03
    letterSpacing: "-0.028em"
  page:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 650
    lineHeight: 1.05
    letterSpacing: "-0.028em"
  page-phone:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 650
    lineHeight: 1.05
    letterSpacing: "-0.028em"
  section:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 650
    lineHeight: 1.12
    letterSpacing: "-0.028em"
  section-phone:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 650
    lineHeight: 1.12
    letterSpacing: "-0.028em"
  card:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.028em"
  base:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  control: "12px"
  card: "20px"
components:
  button-main:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    height: "52px"
  button-soft:
    backgroundColor: "ink at 9%"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "44px"
  card:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.card}"
    border: "1px {colors.line}"
---

# Design System: ShowUp

Tokens live in `src/app/globals.css`, the room in `src/lib/room.ts` (where chairs stand) and `src/components/Room.tsx` (how they look), and the shared parts in `src/components/ui.tsx`. Open `/design` to see all of it drawn by the app's own code.

## Overview

**Creative North Star: "The room"**

An event is a room seen from above. Chairs stand empty, fill in as spots are taken, and then people sit down. That picture is the one loud thing in the product. Type, forms and buttons stay quiet, because people use them while standing at a door or putting money down.

Luma set the bar for calm: narrow pages, modest type, a square picture beside the facts, and one color. The room brings that color. Everything around it is white, grey and ink. The theme is light only, because people read this in daylight and a ticket has to scan.

## The chair

| State | Drawing |
|---|---|
| Free | An outline |
| Taken | The chair fills in |
| Yours, or the next free one | Red, with its number |
| Arrived | Someone sits in it |

**The One Layer Rule.** The chair never changes. Each state adds a layer, so the room reads without color. `arrived` is your red chair plus the person.

**The Red Chair Rule.** `mine` red belongs to one chair, yours, and to the logo. After check-in it stays red, with a person in it. Buttons, links and errors never use it.

People's clothes and hair come from the spot's number. They say nothing about the guest.

## The room

The number of spots and the name decide the layout: up to 12 a circle or a long table, up to 30 tables, curved rows or rows, above that rows. Every room has the same color. Nothing is stored, so `planRoom` must keep giving the same answer: changing its hash or its thresholds rearranges events people already know.

The room is a picture with a text label, never a set of buttons. Numbers show up to 40 spots, up to 80 on larger screens, and never in a room drawn small. Words beside it always name the guest's own spot.

## Colors

White, grey and ink everywhere: **ink** for text, links, focus rings and the main button, **soft** for secondary text, **line** for dividers and card edges, **canvas** behind cards.

The room has three colors of its own: **floor** `#a9d5f2`, **stage** `#c6e4f7` (stages and tables) and **chair** `#1e4668` (taken chairs). They stay inside a room and what is drawn like one: a ticket's stub, a single chair, the band at the end of the home page. Buttons and links never use them. `room-colors.test.ts` checks the contrast, and that `ROOM_HEX` equals `globals.css`.

**Alert** red means something went wrong or can't be undone. **Warn** means a deadline. Both always come with an icon and words.

## Typography

Reddit Sans for everything. It covers Vietnamese, because event names can be in any language.

Three weights, and no others. `globals.css` sets `font-bold` to 650, where Tailwind has 700.

| Weight | Class | For |
|---|---|---|
| 400 | none | Everything people read: sentences, hints, fine print |
| 600 | `font-semibold` | What people press (links, buttons, tabs), labels, and the words that matter in a line, such as a name, a date or an error |
| 650 | `font-bold`, and every `h1` to `h3` | Titles, the numbers a card is about, and the logo |

Six sizes, and no others. Each class sets its own size for a phone and a computer, so a screen never sets two.

| Class | Phone | From 1024 px | For |
|---|---|---|---|
| `text-display` | 38 px | 62 to 74 px, with the window | The home page's headline |
| `text-page` | 34 px | 44 px | A page's title, and the home page's sections |
| `text-section` | 28 px | 30 px | The title at the door and on a page that only says something, and the one number a card is about |
| `text-card` | 22 px | 22 px | What a card is about |
| `text-base` | 17 px | 17 px | Everything else |
| `text-sm` | 15 px | 15 px | Hints and fine print, in soft |

Nothing is smaller, except numbers drawn on chairs. The name in the home page's footer is a picture, sized by the page. Lines run up to 65 characters.

## Home

One headline in the middle, one button, and right below them one room of 25 spots that tells the story of an evening. Four steps stand under the room, and pressing one shows it in the chairs and in the four amounts at the room's foot ("Held", "Back to guests", "To the fund", "To you"). `lib/home-story.ts` holds who sits where and what is held at each step, and a test checks that the amounts add up. "To you" is always $0. On a laptop, 1440 by 900 px, the headline, the room, the amounts and the first line of each step are on screen together.

From 768 px the room is a wide hall, `WIDE_ROOM`, which only this page draws. Below that it is the square room an event would get. Below 1024 px the steps pass by sideways right under the room, so a pressed step and what it changes are on screen together.

The room starts empty and fills once, in about four seconds, up to the step at the door. The amounts count along with the chairs, in whole deposits, so they always add up (`useCount`). Touching a step ends that, and it doesn't play again when someone comes back. Without JavaScript the room stays empty and every step can be read.

Further down, each section plays once when it scrolls into view, inside `Enter`, with the styles `wait:` and `go:` (owner, 2026-12-24). What moves shows what happens: chairs fill the room, a ticket comes out, a scan is followed by "Spot 19 is here", $5 lands with whoever gets it, a guest sits down on the red chair. Headings and running text don't move there, nothing repeats, and without JavaScript or with reduced motion everything is simply there.

"People sign up for free events, then don't come." says why a deposit, and lets the reader pick spots and a deposit. The room and the amount follow, and the soft button takes both along: `/new?spots=60&deposit=10`.

The header stays at the top on this page only, with a line under it once the page has scrolled, unless the window is under 480 px tall. The footer is ink on this page only, and ends in "ShowUp" as wide as the page. The variant `home:` styles both, from a mark (`HomeMark`) that is in the document only on this page.

Every section has its own layout, on white, canvas, the room's blue or ink in turn. "Five ways a deposit ends" is a table on ink with a column for the guest, the fund and you. Yours is $0 all the way down, and each row opens the $5 transaction that did it. The row of chairs above the footer shows whole chairs and stays inside the page's edges, like everything else (owner, 2026-12-23).

`HomeViews` draws three phone screens from the app's own parts, with the story's event and spot 19, each in a phone's ink frame. They are pictures: inert, and hidden from screen readers, with a caption each. The demo is offered once, at the end of the page with a soft "Create event" beside it, and not in the footer (owner, 2026-12-25).

## Layout

Pages are 1,144 px wide, 20 px from the screen's edges on a phone and 24 px from 1024 px up. The header, every section and the footer keep these edges through the `page` utility, and a band of color may run past them but its content may not. An event leads with its name and state. From 768 px it has two columns: the room on the left, 300 px up to 1023 px and 380 px from 1024 px and staying in view, and the name, facts, cards and rules on the right. On a phone the order is the name, then the room, small, 96 px beside the count, the date and the place, then the card with the button that saves a spot, so a guest knows what for before how much and sees that button without scrolling. The key to the chairs shows only beside a large room. Judge that at 390 by 664 px, which is what Safari leaves of an iPhone. From 768 px the date and place come first in the right column, before the card that saves a spot. A held ticket still comes first. Once the person has a ticket it comes right after the name, before the date and place, so its code is on screen when they open the link at the door. The room is then large, at the end, as it is for whoever runs the event and for a guest who is offered no action (the event is full, over or cancelled). /new uses the same two columns.

/demo has its title across the top and two equal cards: running one yourself, and a finished event with its room as it ended.

At the door a computer shows the camera, the last result, the count and the room on the left, and the guest list on the right. A phone shows one card after the other, with a bar at the bottom for "Scan" and "Guest list". Beside the list the count stands without the room. The bar ends with the page's content and respects the phone's safe area, so it never covers a guest's button.

Controls have 12 px corners, cards and rooms 20 px. Cards are white on canvas with a 1 px line, and never sit inside cards. Only a card that is a link as a whole casts a shadow, a soft one in ink, and only under the pointer: the events in "Your events" (owner, 2026-12-24). Nothing else does.

## Components

- **Buttons:** three looks. Main (ink), soft (ink at 9%) and danger (alert text, with a tint under the pointer). `large` is 52 px for what the screen is for, `medium` is 44 px for everything beside it. A button's height, padding and text size are never overridden, and `parts.test.ts` checks that. `busy` shows a spinner and blocks a second press.
- **Text actions:** `TEXT_ACTION`, semibold ink, 44 px tall, for a way out or a small choice.
- **Choice bar:** two or more ways to go, side by side in one grey bar. The chosen one is white with an ink edge.
- **Folds:** a row with a chevron that opens in place, for what most people don't need.
- **Fields:** label above, hint below, then the error with an icon. In a wide card the label stands beside the field. Filled with a light grey, without an edge.
- **Notices and chips:** a tint, an icon and words.
- **Door:** under the event's name, anyone but the organizer reads that they use the organizer's link, and that they are still signed in to their own account.
- **Header:** quiet links. Signed out: "Create event" (from 640 px) and "Sign in", a soft button that opens a dialog where you are, with "Create an account" and "Sign in". The main one is "Sign in" on a device that had an account before. What went wrong shows in the dialog, which stays open. A new account made on the home page leads to "Your events"; anywhere else you stay. "Your events" shows the same two choices while signed out. Signed in: "Your events" and "Sign out". It stays one row on a phone: there "Sign out" is its icon alone, still named "Sign out" and 44 px square or more.
- **Create:** the event's name is typed straight into a field the size of a page title. Two cards follow: when and where, then spots and deposit.
- **Review step:** on /new the valid form makes way, on the same page, for what will be created: the room (large from 768 px), the title with a soft "Edit" beside it, the times in the event's zone with the organizer's own time beside them when it differs, then the place, the deadlines the organizer agrees to, the spots, deposit and fund as facts with icons. Under the button it says how often the device will ask, and that creating costs nothing. "Create event" is the one solid button, with "Nothing can be changed after this." beside it, and it alone asks for the passkey. "Edit" brings the form back with every value kept. A link that asks for a number of spots, `/new?spots=70`, closes the review, so it never shows spots the form no longer holds. After a look at another page the review is still there.
- **Without passkeys:** a browser that has none gets `NoPasskeys` where the button or the form would be, with "Copy the link". A closed passkey prompt is answered with a neutral notice, never in alert red.
- **Deposit presets:** the deposit field has "$" before the number and a choice bar under it, $1, $5, $10 and $20, that fills it. Spots use a stepper, with a number you can type between − and +.
- **Times:** a date, an hour and a minute in steps of five, each picked with a click. The browser's own date-and-time field isn't used, because its calendar has no clock in Safari and Firefox. A new event starts at six in the evening, a week ahead. "Ends" stays three hours after "Starts" until someone sets it.
- **Time zone labels:** the menu names each zone by its city with the offset, "Ho Chi Minh City (GMT+7)", from `Intl`, while the value stays the IANA name. This browser's zone comes first, then the common ones, then the rest.
- **Your events:** /events answers three questions in order. "Needs you" comes first, only when there is something: "Needs closing" or "Deposits to return" for the organizer, "Deposit due back" for a guest. Then a choice bar, "Upcoming", "Past" and "Viewed", each with its count. Upcoming is a timeline: first "On now", for events that have started and can still check people in, each with its day, then what is still to come, the soonest first, under "Today", "Tomorrow" or the date (owner, 2026-12-26). Past has the latest first under each month, one plain line per event without a room, ten at a time with "Show more". An event is in the list once, and says "Organizer · 41 of 48 spots taken", "Guest · Spot 3. $5 deposit held", or both. A spot that was given up isn't listed. Days, months and times are on the event's own clocks. "Viewed" has the events someone only opened in this browser, with day, time and place, and what is over last. It says so in a line above, leaves out their own events, and signing out clears it. Someone signed out, or without events of their own, sees it under "Events you looked at" without the tabs. It is never on the home page (owner, 2026-12-25). What the account holds stands under the title, with a way down to it. The account itself comes last: the balance, the short address with its public record, "Copy address" and "Send", which opens the form in place, and a fold with the full address and its code. Rows appear as the ledger answers, and the list's shape shows until the first ones do.
- **Demo guide:** the step to do now has its own button, closing the event included. On a phone only that step shows, with "Show all 5 steps" below it. The organizer's card has no solid button in a demo.
- **Steps for a new guest:** someone without an account sees the three steps to a spot under the Save button, so the button stays in view on a phone. Once they have an account that needs USDC the list stands above the button, with `AddUsdc` inside step two. Everyone else reads one sentence instead (owner, 2026-12-26).
- **Ticket:** the event's floor with your red chair, torn along the dashes from the code. The saved image looks the same. Until the event starts its solid button is "Add to calendar", soft for an organizer: the entry says until when the spot can be given up, and reminds before that. Calendars treat reminders differently, so the page promises none.
- **Door results:** the newest result is a solid band for 3 seconds, in ink for a guest and in alert for a refusal, with white text. After that it becomes a neutral card (white, 1 px line, normal text) with its age ("12 s ago"), never dimmed. Age comes from a stored time, not a counter.
- **Link preview:** the event's room with every chair free, and no words in the picture. The text says when, where and how much, on the event's own clocks. A place that is only a link is left out, and so is anything that can change, such as spots left: chat apps keep the first preview they get. `ROOM_HEX` repeats its colors, and a test keeps them equal to `globals.css`.
- **The site's own preview:** a picture of the top of the home page with its headline, `src/app/opengraph-image.png`. Take it again when that changes.
- **Now and next:** the organizer card opens with a track, Share, Check in, Close, and a box that says what to do now and what comes next, with its time. `organizerSteps` in `lib/organizer-steps.ts` holds every sentence, and a test covers each state of an event. When something stops being possible the words say why: the link for guests goes away at the start, and "Now" says so. A cancelled event has no track, and a demo has its guide instead (owner, 2026-12-26).
- **Step marks:** a round `StepMark` in `Steps.tsx`, for the track and the demo guide: ink for now, a check mark for done, an outline for later.
- **Organizer card:** until check-in opens the link for guests comes first, with "Copy" as the solid button, then the numbers, and check-in after a line. Once it opens, "Check people in" is first and solid. When check-in has closed with deposits left, "Close this event" is, in the same card. Everyone else has a card of its own for that. The organizer's own spot waits in a fold, "Save a spot for yourself", which is open in a demo.
- **USDC:** `UsdcOnStellar` in `Usdc.tsx` names the money and the network with their marks, wherever someone brings USDC, pays with it or holds it. `AddUsdc` goes in the order people do it: tell the wallet who issues USDC, get some, send it to this address, then the button. The ShowUp address shows whole. The issuer is short, in a line of its own, so nobody sends to it. Once there is enough, the card says what the account has.
- **Addresses:** `shortAddress` keeps six characters at both ends, the parts people compare. The passkey prompt doesn't show where money goes, so the form says it, and refuses USDC's and ShowUp's own addresses.
- **Public record:** a transaction if the page knows it, or else what the person's own account did. The contract and the fund have their own links where the page says where a deposit goes.
- **Deadlines about money** are on the event's clocks, with the reader's own beside them when those differ.
- **Icons:** Lucide, 20 px, always beside words. The only others are the marks of USDC and Stellar: USDC in Circle's blue, Stellar in ink.
- **Logo:** a red chair and "ShowUp", always together where there is room. It is drawn for small sizes, with an even gap and a heavier back than the chairs in a room. `Logo.tsx`, `icon.svg` and `apple-icon.png` (white on red, for a phone's home screen) share one drawing: change them together.
- **Motion:** on the home page chairs fade from one step's state to the next, one after the other: once by themselves as the page opens, then when a step is pressed. "Home" says what else plays there. Chairs glide when their number changes, at the door a guest sits down when scanned, and a ticket comes out below its stub in 500 ms once a guest saves a spot. The account dialog fades in, and what is pressed gives a little: a button or a card shrinks, a row in a list turns grey. Everything else is 150 to 300 ms and only when something changes. With reduced motion everything is in place at once.

## Do's and Don'ts

### Do:
- **Do** say why, when a button or a link goes away.
- **Do** have one solid button on a screen.
- **Do** say what happens to the money, next to the button that moves it.
- **Do** keep every touch target at least 44 px tall.
- **Do** use the words "deposit", "spot" and "returned".
- **Do** keep an empty status region in the page, with `empty:sr-only`. A hidden one isn't read aloud when it fills.
- **Do** take the keyboard along when a button makes way for something else, with `useFollow` and `useQuestion` in `focus.ts`.

### Don't:
- **Don't** write "gas", "token" or "sign transaction" in a task. "USDC", "wallet" and "address" are fine: the people using ShowUp already use web3 (owner, 2026-12-22).
- **Don't** use the red of your chair for anything else.
- **Don't** put a small label above a heading.
- **Don't** add a cover image, a gradient or an illustration next to a room. The room is the picture.
- **Don't** show a spinner for a page that's loading. Show its shape.
