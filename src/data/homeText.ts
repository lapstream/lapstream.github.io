import { DOWNLOAD, guide } from './links'

// The home page's words, in the order they appear. Every claim must be true of the current release.
export const page = {
  title: 'Lapstream: timing, formats and broadcast graphics for drone racing',
  description: 'Free, open-source software for running drone-racing events: race timing, any format you can draw, and live graphics for OBS, from one laptop at the side of the track.',
}

export const hero = {
  heading: 'Timing, formats and broadcast graphics for drone-racing events',
  text: 'Run the race, run the format, and put it all on the stream, from one laptop at the side of the track.',
  play: 'Play the animation',
}

export const notes = {
  timing: {
    heading: 'Every pass, on the record',
    text: "Lapstream times the race itself and draws each pilot's signal as they fly. If a lap looks wrong, put it right: the timer's own data never changes.",
    link: { text: 'How to put a lap right', href: guide('race-day/fixing-laps') },
  },
  pilots: {
    heading: 'Start with your pilots',
    text: 'Add someone once and they can fly in every event after that. A name is all you need; a photo, a team and a short code for the graphics can come later.',
    link: { text: 'Adding pilots and teams', href: guide('event/pilots-and-teams') },
  },
  draw: {
    heading: 'Draw your own format',
    text: 'Most race software gives you a list to pick from. Here you wire it up: this card shares twelve pilots into three heats, and each wire says where they go next.',
    link: { text: 'How a format works', href: guide('explanation/how-a-format-works') },
  },
  qualifying: {
    heading: 'Qualify on your terms',
    text: 'Rank pilots on their best laps in a row, the average of their fastest, or the race result. The standings move as each race is flown.',
    link: { text: 'Every format setting', href: guide('reference/format') },
  },
  bracket: {
    heading: 'Brackets by the rule book',
    text: 'The FAI and MultiGP double-elimination brackets are built in, transcribed from their own rules. Seed one from qualifying and it fills itself in.',
    link: { text: 'Choosing a format', href: guide('event/choosing-a-format') },
  },
  result: {
    heading: 'Everyone gets a place',
    text: 'The result adds itself up, from the winner to whoever went out first. Give pilots time to query it, then lock it so nothing changes by accident.',
    link: { text: 'Running a race, start to finish', href: guide('race-day/running-a-race') },
  },
  overview: {
    heading: 'See it run before anyone flies',
    text: 'A dry run plays the whole event through with made-up results, in a few seconds, and saves nothing.',
    link: undefined,
  },
  stream: {
    heading: 'Then put it on the stream',
    text: "Live graphics for OBS, each from a link you paste in once. They follow the race by themselves, so there's nothing to press while it runs.",
    link: { text: 'What each graphic shows', href: guide('broadcast/overlays') },
  },
  look: {
    heading: 'Make it look like your event',
    text: 'Start from one of three themes, then add your own colours, logo, sponsors and background. Every graphic changes together.',
    link: { text: "Choosing the graphics' look", href: guide('broadcast/overlay-theme') },
  },
}

export const hardware = {
  heading: 'Supported hardware',
  text: 'Plug in a timer and Lapstream runs the race on it, from the start tones to the last lap. More are coming.',
  link: { text: 'Using another timing system instead', href: guide('timer/other-system') },
  // What is said of each must match the status table in Lapstream's README.
  laprf: {
    name: 'ImmersionRC LapRF 8-Way',
    text: 'Tested indoors on version 1. Outdoors and version 2 are still to be tried.',
    link: { text: 'Setting up a LapRF', href: guide('timer/laprf') },
  },
  fpvgate: {
    name: 'FPVGate',
    text: 'Tested with one drone so far. It has yet to run a full race.',
    link: { text: 'Setting up an FPVGate', href: guide('timer/fpvgate') },
  },
  rotorhazard: { name: 'RotorHazard', text: 'Coming soon. It is planned, but not built yet.', link: undefined },
}

export const firstRace = {
  heading: 'Run your first race now',
  text: 'No timer? The demo has a virtual one: Lapstream makes up the laps for twelve made-up pilots, and you run the race. Lapstream is free, open source and in beta, and it runs on Windows.',
  download: { text: 'Download Lapstream', href: DOWNLOAD },
  tutorial: { text: 'Follow the tutorial', href: guide('tutorial/index') },
}
