import { DOWNLOAD, guide } from './links'

// The home page's words, in the order they appear. Every claim must be true of the current release.
export const page = {
  title: 'Lapstream: timing, formats and broadcast graphics for drone racing',
  description: 'Free, open-source software for running drone-racing events: race timing, any format you can draw, and live graphics for OBS, from one laptop at the side of the track.',
}

export const hero = {
  heading: 'Timing, formats and broadcast graphics for drone-racing events',
  text: 'From the first start tone to the final result, run your whole event from one laptop at the side of the track.',
  play: 'Play the animation',
}

export const notes = {
  timing: {
    heading: 'It starts with a lap',
    text: 'A drone crosses the line and its lap time appears. If the timer misses one, Lapstream points it out, and you can put it right in a few clicks.',
    link: { text: 'How to put a lap right', href: guide('race-day/fixing-laps') },
  },
  pilots: {
    heading: "Who's flying?",
    text: 'Add someone once and they can fly in every event after that. A name is all you need; a photo, a team and a short code for the graphics can come later.',
    link: { text: 'Adding pilots and teams', href: guide('event/pilots-and-teams') },
  },
  draw: {
    heading: 'Draw your own format',
    text: 'Most race software gives you a list to pick from. Here you can start with a ready-made format or build your own: add qualifying, brackets and finals, then wire them together to suit your event.',
    link: { text: 'How a format works', href: guide('explanation/how-a-format-works') },
  },
  qualifying: {
    heading: 'Qualify on your terms',
    text: 'Rank pilots on their best laps in a row, the average of their fastest, or the race result. The standings update after every race, so everyone knows where they stand.',
    link: { text: 'Every format setting', href: guide('reference/format') },
  },
  bracket: {
    heading: 'Brackets by the rule book',
    text: 'The FAI and MultiGP double-elimination brackets are built in, transcribed from their own rules. Qualifying sets the starting order, then pilots move on to their next race automatically.',
    link: { text: 'Choosing a format', href: guide('event/choosing-a-format') },
  },
  result: {
    heading: 'And the winner is…',
    // Whoever is top of the card beside it.
    text: 'Havoc, this time. Lapstream works out the final places from first to last, with no spreadsheet. Give pilots time to check them, then lock the results.',
    link: { text: 'Running a race, start to finish', href: guide('race-day/running-a-race') },
  },
  overview: {
    heading: 'See it run before anyone flies',
    text: 'A dry run plays the whole event through with made-up results, in a few seconds, and saves nothing.',
    link: undefined,
  },
  stream: {
    heading: 'Then put it on the stream',
    text: "There's a graphic for every moment: a timing tower for the race, a recap when it ends, a line-up for the next heat and a bracket for the finals. Add each one to OBS with a link.",
    link: { text: 'What each graphic shows', href: guide('broadcast/overlays') },
  },
  look: {
    heading: 'Make it look like your event',
    text: 'Start from one of three themes, then add your own colours, logo, sponsors and background. Want to go further? Restyle it with your own CSS.',
    link: { text: "Choosing the graphics' look", href: guide('broadcast/overlay-theme') },
  },
}

// The course by day and by night. Each `picture` is what it shows, for someone who can't see it.
export const track = {
  day: {
    heading: 'Learn the track before you fly it',
    text: 'Draw the course with its gates and flags, then share it as a link or a printed code. Pilots open it on their phones and fly a lap in 3D, with no app and no account.',
    link: { text: 'Drawing a track', href: guide('event/track') },
    picture: "Example: the demo's track in 3D by day, with the line of the lap through its gates and round its flags",
  },
  fly: 'Fly the demo track',
  night: {
    heading: 'Lights that follow the action',
    text: 'Put WLED lights on your gates, and choose what they do as pilots get ready, at the start and at the finish. During the race, the gates turn the colour of whoever is leading.',
    link: { text: 'Setting up the lights', href: guide('event/lights') },
    picture: "Example: the same track by night, with the gates the leader has passed lit in pink and the rest in blue",
  },
}

export const hardware = {
  heading: 'Supported hardware',
  text: 'Plug in a timer and Lapstream runs the race on it, from the start tones to the last lap. NaeTime is supported too.',
  link: { text: 'Using another timing system instead', href: guide('timer/other-system') },
  // These are about the timers themselves. The LapRF's record at major competitions is the maintainer's
  // own experience of working at them. What Lapstream supports must match its README's status table.
  laprf: {
    name: 'ImmersionRC LapRF 8-Way',
    text: 'The gold standard in drone-race timing: robust hardware, tried and tested at major competitions.',
    link: { text: 'Setting up a LapRF', href: guide('timer/laprf') },
  },
  rotorhazard: {
    name: 'RotorHazard',
    text: 'An open-source timer you can build yourself, with a receiver for each pilot. Lapstream connects to it through a free plugin.',
    link: { text: 'Setting up a RotorHazard timer', href: guide('timer/rotorhazard') },
  },
  fpvgate: {
    name: 'FPVGate',
    text: 'An open-source timer you build yourself from two small boards. It times up to eight pilots, over USB, network cable or Wi-Fi.',
    link: { text: 'Setting up an FPVGate', href: guide('timer/fpvgate') },
  },
}

export const firstRace = {
  heading: 'Run your first race now',
  text: 'No timer? The demo has a virtual one: Lapstream makes up the laps for twelve made-up pilots, and you run the race. Lapstream is free and open source, and it runs on Windows and Linux.',
  download: { text: 'Download Lapstream', href: DOWNLOAD },
  tutorial: { text: 'Follow the tutorial', href: guide('tutorial/index') },
}

// What the asterisks above refer to, at the foot of the page.
export const smallPrint = {
  text: "Lapstream is in beta, so try it at a practice day before you use it at an event. On Linux, it has been tried on Linux Mint, but nobody has tested the graphics in OBS there yet. The LapRF has been tested indoors, and the FPVGate with one drone. RotorHazard and NaeTime haven't timed a real drone yet. The gates' lights have followed a race on two of them so far.",
  link: { text: 'How far each timer has been tested', href: `${guide('timer/index')}#choose-a-timer` },
}
