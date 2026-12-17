---
name: ShowUp
description: An event is a room of numbered seats, and color is their state.
colors:
  ink: "#151a45"
  ink-raised: "#262c63"
  soft: "#4b5079"
  edge: "#767da9"
  line: "#d9def2"
  pale: "#e9ecfa"
  canvas: "#f5f6fd"
  white: "#ffffff"
  taken: "#2b4bdb"
  mine: "#ffb61a"
  mine-strong: "#ffa502"
  mine-tint: "#fff4da"
  mine-text: "#7a4b00"
  here: "#0b7350"
  here-tint: "#e0f4ec"
  alert: "#b3261e"
  alert-tint: "#fdecea"
typography:
  display:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1.03
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
rounded:
  control: "12px"
  card: "20px"
spacing:
  tight: "8px"
  group: "20px"
  card: "24px"
  section: "96px"
components:
  button-main:
    backgroundColor: "{colors.mine}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "52px"
    padding: "12px 24px"
  button-main-hover:
    backgroundColor: "{colors.mine-strong}"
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
---

# Design System: ShowUp

The tokens live in `src/app/globals.css` and the shared parts in `src/components/ui.tsx`. Open `/design` to see them drawn by the app's own code.

## Overview

**Creative North Star: "Full house"**

An event is a room of numbered seats. Anyone who looks at the room sees how it's going: which seats are free, which are taken, which one is theirs, who has arrived. That picture is the one loud thing in the product. Forms, cards and buttons are calm and familiar, because people use them while standing at a door or putting money down.

The theme is light only. People read this on phones in daylight and in bright lobbies, and a ticket has to scan.

## Colors

Cool paper, deep ink, and three saturated colors that each mean one thing.

- **Taken** (#2b4bdb): a taken seat, links, focus rings.
- **Mine** (#ffb61a): your seat, the seat being looked at, and the main action.
- **Here** (#0b7350): a guest who arrived, a deposit that went back.
- **Alert** (#b3261e): something went wrong, or can't be undone.
- **Ink** (#151a45): text, and the few panels that lead: the home page's room, a ticket's stub, the demo guide.
- **Soft** (#4b5079): secondary text. **Edge** (#767da9): borders of form controls. **Line** (#d9def2): dividers. **Pale** (#e9ecfa): free seats and quiet fills. **Canvas** (#f5f6fd): behind cards.

**The One Meaning Rule.** If a saturated fill isn't a state or the main action, it's the wrong color. The home page's closing band is the only exception.

**The Never Color Alone Rule.** Every state also has words or an icon beside it. An arrived seat carries a check mark in rooms of up to 40; above that, the count and the guest list say it.

## Typography

**Font:** Bricolage Grotesque for everything, with its optical sizes on, so small text stays plain and large text gets its character.

- **Display** (700, 60 px): the home page's headline. 48 px on a phone.
- **Headline** (700, 48 px): page titles. 36 px on a phone.
- **Title** (700, 28 px and 22 px): what a card is about, and section titles.
- **Body** (400, 16 px): no line longer than 65 characters. Introductions are 18 px.
- **Label** (600, 16 px): field labels, buttons, links that act.
- **Fine print** (400, 14 px, Soft): hints and deadlines. Nothing is smaller.

Numbers that change or line up use tabular figures.

## Layout

One column up to 1024 px, then content on the left and a 24 to 28 rem panel on the right. The `page` utility sets the width (72 rem) and the side padding (20 px, 32 px on a computer). Cards are 20 px apart. Things that belong together are 8 to 16 px apart.

On a phone, the panel with the main action comes before the room.

## Elevation & Depth

Cards are white on the canvas, with a 1 px Line ring and one soft shadow: `0 1px 2px rgb(21 26 69 / 0.05), 0 12px 32px -16px rgb(21 26 69 / 0.18)`. There is one level, and cards never sit inside cards.

## Shapes

**The Seat Rule.** Only seats have the seat's shape: round back, flat base (34% above, 14% below). The logo is a seat, and so is the mark on an empty page. Controls have even 12 px corners, cards 20 px, chips are round.

## Components

- **Buttons:** 52 px tall, or 44 px for secondary places. Main (amber), dark (ink), quiet (outlined), ghost (plain), danger (red text). Hover changes the fill, pressing moves it 1 px, and `busy` shows a spinner and blocks a second press.
- **Fields:** label above, hint below, then the error with an icon. 48 px tall, Edge border. An invalid field has an Alert border and tint.
- **Notices and chips:** a tint, an icon and words. Four tones: info, good, warning, problem.
- **Seat map:** a picture, never a set of buttons. Lists carry the actions.
- **Ticket:** an ink stub with the seat in amber, torn along the dashes from the code below it. The saved image looks the same.
- **Icons:** Lucide, 20 px, in the color of the text. Always beside words.
- **Motion:** 150 to 300 ms, only when something changes. The one arranged moment is the home page's room filling up once. Nothing moves with "reduce motion" on.

## Do's and Don'ts

### Do:
- **Do** have one amber button on a screen.
- **Do** say what happens to the money, next to the button that moves it.
- **Do** keep every touch target at least 44 px tall.
- **Do** use the words "deposit", "spot" and "returned".

### Don't:
- **Don't** write "wallet", "gas", "token" or "sign transaction" in a task.
- **Don't** use the seat's shape for buttons, fields or cards.
- **Don't** put a small label above a heading.
- **Don't** underline links that stand alone. Blue and semibold is enough.
- **Don't** show a spinner for a page that's loading. Show its shape.
