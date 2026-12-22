---
name: ShowUp
description: An event is a room seen from above. Chairs fill in, then people sit down.
colors:
  ink: "#161c18"
  ink-raised: "#303a34"
  edge: "#6c7f8b"
  white: "#ffffff"
  mine: "#d9330f"
  alert: "#b3261e"
  alert-tint: "#fdecea"
  warn: "#7a4b00"
  warn-tint: "#fff4da"
  sky-floor: "#a9d5f2"
  sky-stage: "#c6e4f7"
  sky-chair: "#1e4668"
  sky-tint: "#f0f7fc"
  sky-soft: "#46606f"
  sky-line: "#cfe0eb"
typography:
  display:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 650
    lineHeight: 1.02
    letterSpacing: "-0.028em"
  headline:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 650
    lineHeight: 1.04
    letterSpacing: "-0.028em"
  title:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.028em"
  display-phone:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "2.375rem"
    fontWeight: 650
    lineHeight: 1.04
    letterSpacing: "-0.028em"
  wordmark:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "1.3125rem"
    fontWeight: 650
    lineHeight: 1
  body:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Reddit Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.5
rounded:
  control: "12px"
  card: "20px"
components:
  button-main:
    backgroundColor: "{colors.sky-chair}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    height: "52px"
    padding: "12px 24px"
  button-dark:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
  button-quiet:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "48px"
  card:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.card}"
    padding: "24px"
  story-art:
    backgroundColor: "{colors.sky-floor}"
    rounded: "{rounded.control}"
    padding: "12px"
---

# Design System: ShowUp

Tokens live in `src/app/globals.css`, the room in `src/lib/room.ts` (where chairs stand) and `src/components/Room.tsx` (how they look), and the shared parts in `src/components/ui.tsx`. Open `/design` to see all of it drawn by the app's own code.

## Overview

**Creative North Star: "The room"**

An event is a room seen from above. Chairs stand empty, fill in as spots are taken, and then people sit down. That picture is the one loud thing in the product. Type, forms and buttons stay quiet, because people use them while standing at a door or putting money down.

Luma set the bar for calm: narrow pages, modest type, a square picture beside the facts, and color that comes from the event. The theme is light only, because people read this in daylight and a ticket has to scan.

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

The number of spots and the name decide the layout: up to 12 a circle or a long table, up to 30 tables, curved rows or rows, above that rows. The name picks one of five color pairs. Nothing is stored, so `planRoom` must keep giving the same answer: changing its hash, its thresholds or the order of `ROOM_COLORS` repaints events people already know.

The room is a picture with a text label, never a set of buttons. Numbers show up to 40 spots, up to 80 on larger screens, and never in a room drawn small. Words beside it always name the guest's own spot.

## Colors

White and ink everywhere. Each room brings six colors: **floor**, **stage** (stages and tables), **chair** (taken chairs, links, the main button, focus rings), **tint** (behind cards), **soft** (secondary text) and **line** (dividers).

| Room | Floor | Stage | Chair |
|---|---|---|---|
| Sky | `#a9d5f2` | `#c6e4f7` | `#1e4668` |
| Mint | `#bfe3cf` | `#d6efe0` | `#1f5a41` |
| Butter | `#f7dc8a` | `#fbe9b5` | `#6b3f12` |
| Blush | `#f5c3cc` | `#f9d9df` | `#7e2440` |
| Stone | `#d9dee2` | `#eaedef` | `#33424e` |

`data-page-room` on a page's `<main>` colors the whole page. `data-room` colors one picture. Pages that aren't about one event are sky. `room-colors.test.ts` checks the contrast of every pair.

**Alert** red means something went wrong or can't be undone. **Warn** means a deadline. Both always come with an icon and words.

## Typography

Reddit Sans for everything, in regular, semibold and 650 for headings. It covers Vietnamese, because event names can be in any language.

- **Display** 60 px, 38 px on a phone: the home page's headline.
- **Headline** 44 px, 34 px on a phone: page titles.
- **Section** 32 px and **title** 24 px: sections, and what a card is about.
- **Body** 17 px, introductions 19 px, lines up to 65 characters.
- **Fine print** 15 px, in soft. Nothing is smaller, except numbers drawn on chairs.

## Home timeline and /demo

`StoryArt` draws each step of the home page's example event from the real parts: the free room, the ticket stub ("Spot 19 is yours"), the door's solid result band ("Spot 19 is here") and two free chairs with the fund's name. The /demo card for a finished event shows that event's room as it ended, then one line saying who came, and the link to it.

## Layout

Pages are 980 px wide, 20 px from the screen's edges on a phone and 24 px from 1024 px up. The header, every section and the footer keep these edges through the `page` utility, and a band of color may run past them but its content may not. An event leads with its name and state. From 768 px it has two columns: the room on the left, 300 px up to 1023 px and 380 px from 1024 px and staying in view, and the name, facts, cards and rules on the right. On a phone the order is the name, then the room, small, 96 px beside the count, then the card with the button that saves a spot, then the date and place, so a guest sees that button without scrolling. Judge that at 390 by 664 px, which is what Safari leaves of an iPhone. From 768 px the date and place come first in the right column, before the card that saves a spot. A held ticket still comes first. Once the person has a ticket it comes right after the name, before the date and place, so its code is on screen when they open the link at the door. The room is then large, at the end, as it is for whoever runs the event and for a guest who is offered no action (the event is full, over or cancelled). /new uses the same two columns.

Controls have 12 px corners, cards and rooms 20 px. Cards are white with a 1 px line and almost no shadow, and never sit inside cards. Only the room casts a real shadow, in its own color.

## Components

- **Buttons:** 52 px tall, or 44 px in secondary places. Main (chair color), dark (ink), quiet (outlined), ghost (plain), danger (alert text). `busy` shows a spinner and blocks a second press.
- **Fields:** label above, hint below, then the error with an icon. White with an edge border.
- **Notices and chips:** a tint, an icon and words.
- **Header:** quiet links, never a pill. Signed out: "Demo", "Create event" (from 640 px) and "Sign in". Signed in: "Your events" and "Sign out". It stays one row on a phone: there "Sign out" is its icon alone, still named "Sign out" and 44 px square or more, and "Demo" makes way once signed in and on event and door pages.
- **Review step:** on /new the valid form makes way, on the same page, for what will be created: the room drawn large, the title, the times in the event's zone with the organizer's own time beside them when it differs, then the place, spots, deposit and fund as facts with icons. "Create event" is the one solid button, with "Nothing can be changed after this." beside it, and it alone asks for the passkey. A quiet "Edit" brings the form back with every value kept. A new link to /new closes the review, so it never shows spots the form no longer holds.
- **Deposit presets:** the deposit field has "$" before the number and four quiet buttons under it, $1, $5, $10 and $20, that fill it. Spots use the home page's stepper, with a number you can type between − and +.
- **Time zone labels:** the menu names each zone by its city with the offset, "Ho Chi Minh City (GMT+7)", from `Intl`, while the value stays the IANA name. This browser's zone comes first, then the common ones, then the rest.
- **Your events:** /events lists the events the signed-in account organizes, in both instances, newest first. Each row is one link: a small room with every chair free, the title, the date in the event's zone, the phase chip as on the event page, and "Demo" for demo events. Rows appear as the ledger answers, and the list's shape shows until the first ones do. "Opened on this device" follows in the same page.
- **Ticket:** the event's floor with your red chair, torn along the dashes from the code. The saved image looks the same.
- **Door results:** the newest result is a solid band for 3 seconds, in the room's chair color for a guest and in alert for a refusal, with white text. After that it becomes a neutral card (white, 1 px line, normal text) with its age ("12 s ago"), never dimmed. Age comes from a stored time, not a counter.
- **Link preview:** the event's room with every chair free, and no words. `ROOM_HEX` repeats its colors, and a test keeps them equal to `globals.css`.
- **The site's own preview:** a picture of the top of the home page with its headline, `src/app/opengraph-image.png`. Take it again when that changes.
- **Icons:** Lucide, 20 px, always beside words.
- **Motion:** people take their seats once when the home page opens, chairs glide when their number changes, at the door a guest sits down when scanned, and a ticket comes out below its stub in 500 ms once a guest saves a spot. Everything else is 150 to 300 ms and only when something changes. With reduced motion everything is in place at once.

## Do's and Don'ts

### Do:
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
