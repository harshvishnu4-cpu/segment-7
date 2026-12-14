// The stages screen: what each stage's row and overview card show.
//  - about: sentences taken word for word from the stage's opening narrator line (js/content/clips.js,
//    from the specification); a unit test checks that each one is still there.
//  - kind, count: short labels for this screen only. They are not in the specification.
//  - colour: the stage's colour, for the rings around its picture on the stages screen (LAYOUT-FORMATS F1).
//  - opening: the picture and the narrator's line of the stage's opening scene (LAYOUT-FORMATS F2).
//  - art: the stage's own picture (`img`, an id in assets/manifest.json) or, where a stage has none,
//    one of the app's line icons (`icon`) drawn on a tile in the style of the word cards.
export const PATH = {
  '7.1': {
    colour: '#F08C3B',
    opening: { image: 'story.ananya-leaves-room2', clip: 's71.n.intro' },
    kind: 'Watch', count: [7, 'turns to speak'], art: { img: 'word.excuse-me' },
    about: 'Ananya knows that Room 12 is on the list, but she does not know how to get there. When the video stops, you speak for Ananya.',
  },
  '7.2': {
    colour: '#2E9D73',
    opening: { image: 'scene.chemist', clip: 's72.n.intro' },
    kind: 'Listen', count: [4, 'scenes'], art: { img: 'bubble.again' },
    about: 'People at shops and counters often speak fast too. Do not guess. Ask, and they will say it again.',
  },
  '7.3': {
    colour: '#3557C5',
    opening: { image: 'scene.clinic-receptionist', clip: 's73.n.intro' },
    kind: 'Speak', count: [6, 'gaps to fill'], art: { icon: 'phone' },
    about: 'You will hear three people. When the person stops, it is your turn. Speak in the gap.',
  },
  '7.4': {
    colour: '#8B5CF6',
    opening: { image: 'scene.bank-queue', clip: 's74.n.intro' },
    kind: 'Read', count: [5, 'sentences'], art: { img: 'word.corridor' },
    about: 'On her first day, Ananya hears many new words, like ‘corridor’ and ‘queue’. Look at the words around the new word, and choose its meaning.',
  },
  '7.5': {
    colour: '#E05A67',
    opening: { image: 'story.meera-walks-up', clip: 's75.n.intro' },
    kind: 'Speak', count: [3, 'parts'], art: { icon: 'chat' },
    about: 'Sometimes people do not understand you. Use different words, add a place or a detail, and ask, ‘Is that clear?’',
  },
  '7.6': {
    colour: '#1F8A9A',
    opening: { image: 'story.walk-together', clip: 's76.n.intro' },
    kind: 'Learn', count: [3, 'answers to say'], art: { img: 'teach.joining-words' },
    about: 'Joining two ideas is also a way to say things clearly. Listen to Sana. Find the small words that join her ideas.',
  },
  '7.7': {
    colour: '#D9A400',
    opening: { image: 'story.walk-together', clip: 's77.n.intro' },
    kind: 'Write', count: [4, 'replies to write'], art: { icon: 'send' },
    about: 'Reply to Sana as Ananya. Join the two ideas with ‘and’, ‘but’ or ‘because’, whichever fits.',
  },
};
