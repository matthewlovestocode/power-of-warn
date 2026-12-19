import no1 from './no1';

// Add new cartoons here; each `svg` function returns the inner markup of a 1080×1080 SVG.
export const cartoons = [
  {
    number: 1,
    slug: 'a-nurse-like-you',
    title: 'A Nurse Like You',
    caption: '“See? She’s a nurse — just like you!”',
    alt:
      'Pen-and-ink cartoon of a video-call “Open Forum”. A grinning executive host points to a nervous nurse who is reading aloud from a script, stage directions included, while an off-screen hand in a suit holds up a “SMILE!” cue card. Four unimpressed nurses watch, and the chat fills with doubts until the host disables it. Caption: “See? She’s a nurse — just like you!”',
    svg: no1,
  },
];

export const getCartoon = slug => cartoons.find(c => c.slug === slug);
