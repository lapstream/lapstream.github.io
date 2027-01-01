// The release of Lapstream whose user guide the site publishes. To publish a newer one, change both.
export const RELEASE = { tag: 'v0.7.0', commit: '0c233ae7a00d3a4ba579041ff383410f0c401fcb' }

// The guide's menu, in the order of its own (`guide/.vitepress/config.mjs` in the Lapstream
// repository). Each page has a description for search engines and the guide's front page.
export const menu = [
  {
    label: 'Start here',
    pages: {
      'tutorial/index': 'Run a whole practice event on your own computer in about half an hour, with made-up pilots and no timing hardware.',
      'tutorial/your-own-event': 'Set up a club practice night of your own, from its pilots and format to its first race, on the virtual LapRF.',
    },
  },
  {
    label: 'Set up your event',
    pages: {
      'event/events': 'Make an event or copy an earlier one, then add its details, logo and sponsors, and draw the track map.',
      'event/pilots-and-teams': 'Add a pilot once and they can fly at every event after that. Enter them in an event, and sort them into classes, disciplines, categories and teams.',
      'event/choosing-a-format': 'Pick one of nine ready-made drone-racing formats, fit it to the number of pilots you have, and try it before the day.',
      'event/track': "Draw the course your pilots fly, with its gates, flags and tunnels, see it in 3D, and share it for pilots to learn on their phones.",
      'event/lights': 'Put WLED lights on your gates and flags, choose what they show at each moment of a race, and have them follow the leader.',
      'event/network': 'Keep spectators off the network you race on, choose who gets each password, and let an admin sign in from another device.',
    },
  },
  {
    label: 'Set up your timer',
    pages: {
      'timer/index': 'The ways Lapstream can get lap times, from a LapRF, RotorHazard, FPVGate or NaeTime timer to other timing software, and how to choose between them.',
      'timer/laprf': 'Take an ImmersionRC LapRF 8-Way from its box to sending Lapstream its passes, with checks to make if nothing arrives.',
      'timer/rotorhazard': 'Use a RotorHazard timer with Lapstream: which versions work, how to install the plugin, connecting it, and what to check if nothing arrives.',
      'timer/fpvgate': 'Connect an open-source FPVGate timer to Lapstream: what you need, the ways to connect it, and what to check if nothing arrives.',
      'timer/naetime': 'Connect a NaeTime timer to Lapstream: the firmware it needs, how to connect it, automatic or manual levels, and what to check if nothing arrives.',
      'timer/other-system': 'Keep running races in your own timing software, and use its results for your format, standings and stream graphics.',
      'timer/levels': 'Set the levels on a LapRF, RotorHazard, FPVGate or NaeTime timer so that real laps are counted and laps nobody flew are not, with a threshold of their own for a pilot it keeps missing.',
    },
  },
  {
    label: 'Race day',
    pages: {
      'race-day/running-a-race': 'Follow one drone race from start to finish: get the pilots ready, start it, watch it, check it and record the result.',
      'race-day/fixing-laps': 'Find laps the timer missed or made up, and put them right. What the timer recorded is always kept.',
      'race-day/when-something-goes-wrong': 'What to do on a race day if Lapstream stops, an overlay is stuck, or the timer or the computer fails.',
    },
  },
  {
    label: 'The broadcast',
    pages: {
      'broadcast/index': 'Add live drone-racing graphics to OBS as browser sources, lay several out together, and check them before you go live.',
      'broadcast/overlays': 'What each overlay shows, and which to use during a race, between races and in the finals.',
      'broadcast/pilot-video': "Put each pilot's name, place and lap times over their own video in OBS, for four or six pilots.",
      'broadcast/overlay-theme': "Choose one of three themes, then use your event's own colours, picture or CSS to change how the overlays look.",
      'broadcast/commentary': 'Lapstream writes a commentary as the races are flown. Show it as text on the stream, or have a voice read it out.',
    },
  },
  {
    label: 'Look it up',
    pages: {
      'reference/format': 'Every setting on the Format page: what it does, why you might change it, and what happens if you do so during an event.',
      'reference/race-control': 'What the Race control page shows and does: the race being run, every race that has run, and those still to come.',
      'reference/glossary': 'The words Lapstream uses for drone racing and its timing, from holeshot and heat to double elimination, one for each idea.',
    },
  },
  {
    label: 'How it works',
    pages: {
      'explanation/how-a-format-works': 'Follow 24 pilots through qualifying and tiered finals to see how the parts of a race format work together.',
    },
  },
] as const

type Pages<Group> = Group extends { pages: infer P } ? keyof P : never
export type GuidePage = Pages<(typeof menu)[number]>
