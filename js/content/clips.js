// Every spoken line in Segment 7, keyed by a semantic clip ID.
// Source of the text: the curriculum specification (CLAUDE.md), unchanged.
// No recorded audio was supplied, so tools/build-audio.mjs renders each line with a
// local text-to-speech voice (development fallback). The same table drives subtitles.
//
// who   : speaker key (see VOICES in tools/build-audio.mjs)
// text  : the exact line
// style : 'normal' | 'fast' | 'slow'
// sub   : false = audio only (long narrator lines are never shown as on-screen text)
//         string = subtitle text that differs from the spoken text

const N = 'narrator';

export const CLIPS = {
  // ---------- shared ----------
  'common.or': { who: N, text: 'Or you can say:', sub: false },
  'common.orShort': { who: N, text: 'Or:', sub: false },

  // ---------- 7.1 Meet Meera ----------
  's71.n.intro': { who: N, sub: false, text: 'Ananya knows that Room 12 is on the list, but she does not know how to get there. A girl with a notebook is walking past. When the video stops, you speak for Ananya.' },
  's71.ananya.1': { who: 'ananya', text: 'Excuse me, how do I get to Room 12?' },
  's71.meera.fast': { who: 'meera', style: 'fast', text: 'Room twelve is just past the Reception, next to Accounts, but the queue is long, so go now.' },
  's71.ananya.2': { who: 'ananya', text: 'Sorry, could you please speak a bit slowly?' },
  's71.meera.slow': { who: 'meera', style: 'slow', text: 'Room 12 is just past the Reception. It is next to Accounts.' },
  's71.ananya.3': { who: 'ananya', text: 'Just past the Reception, next to Accounts. Thank you!' },
  's71.meera.right': { who: 'meera', text: 'That is right. I am going there too, because I am new. I am Meera.' },
  's71.ananya.4': { who: 'ananya', text: 'I am Ananya. This is my first day too!' },
  's71.meera.come': { who: 'meera', text: 'Come, let us go together.' },
  's71.alt.1': { who: 'ananya', text: 'Sorry, where is Room 12?' },
  's71.alt.2': { who: 'ananya', text: 'Excuse me, can you say it slowly, please?' },
  's71.alt.3': { who: 'ananya', text: 'So, Room 12 is just past the Reception, next to Accounts. Thank you.' },
  's71.n.teach': { who: N, sub: false, text: 'You did what Ananya did. First, you asked politely: ‘Excuse me, how do I get to Room 12?’ Meera spoke too fast, so you did not guess. You asked: ‘Sorry, could you please speak a bit slowly?’ Then you said the place back to her, to confirm it: ‘Just past the Reception, next to Accounts.’ Meera said, ‘That is right.’ Your words can be different. Keep the key parts. Now play Ananya\'s part from the start, and at the end, tell Meera your name.' },
  // Review of 10 December 2026: said by the narrator at the start of 'Now you are Ananya', no longer shown on screen.
  's71.n.watch': { who: N, sub: false, text: 'Watch. The video stops when it is your turn.' },
  's71.n.end': { who: N, sub: false, text: 'Well done. You asked, you asked again, and you confirmed, just like Ananya. People at shops and counters often speak fast too. Next, let us practise asking them.' },

  // ---------- 7.2 Ask Before You Guess ----------
  's72.n.intro': { who: N, sub: false, text: 'Meera spoke too fast, and Ananya asked her to slow down. People at shops and counters often speak fast too. Do not guess. Ask, and they will say it again. You are at a chemist\'s shop. Listen to the chemist.' },
  's72.a.fast': { who: 'chemist', style: 'fast', text: 'Take one after breakfast and one after dinner, for five days, and come back if the fever does not go.' },
  's72.a.m1': { who: N, text: 'Sorry, could you please speak a bit slowly?' },
  's72.a.m2': { who: N, text: 'Excuse me, can you say that slowly, please?' },
  's72.a.slow': { who: 'chemist', style: 'slow', text: 'One after breakfast. One after dinner. For five days.' },
  's72.n.card': { who: N, sub: false, text: 'You asked the chemist to speak slowly, and he did. That is one way to ask. There are two more ways. If you missed everything, ask the person to say it again: ‘Sorry, could you please repeat that?’ If you missed only one part, ask for that part: ‘Sorry, how many days?’ Now try the other ways.' },
  's72.b.fast': { who: 'conductor', style: 'fast', text: 'This bus does not go to the station. Get down at the next stop and take twenty-one from the other side.' },
  's72.b.m1': { who: N, text: 'Sorry, could you please repeat that?' },
  's72.b.m2': { who: N, text: 'Sorry, can you say that again, please?' },
  's72.b.slow': { who: 'conductor', style: 'slow', text: 'Get down at the next stop. Take bus twenty-one.' },
  's72.c.fast': { who: 'bankclerk', style: 'fast', text: 'Fill this slip, sign at the back, and stand in line at counter four.' },
  's72.c.m1': { who: N, text: 'Sorry, which counter?' },
  's72.c.m2': { who: N, text: 'Excuse me, what counter did you say?' },
  's72.c.slow': { who: 'bankclerk', style: 'slow', text: 'Counter four. Fill the slip, sign at the back, and go to counter four.' },
  's72.d.fast': { who: 'enquiry', style: 'fast', text: 'The train is on platform three at four-forty. Take the bridge.' },
  's72.d.m1': { who: N, text: 'Excuse me, which platform?' },
  's72.d.m2': { who: N, text: 'Sorry, what platform did you say?' },
  's72.d.slow': { who: 'enquiry', style: 'slow', text: 'Platform three. Four-forty. Take the bridge.' },
  's72.n.end': { who: N, sub: false, text: 'Well done. You asked, and you got a clear answer every time. Next, you will ask, listen, and then say back what you heard, to confirm it.' },

  // ---------- 7.3 Speak in the Gap ----------
  's73.n.intro': { who: N, sub: false, text: 'Ananya asked Meera, listened carefully, and said the place back to her, to confirm it. Meera said, ‘That is right.’ Now you will do the same. You will hear three people. When the person stops, it is your turn. Speak in the gap. The first call is from a clinic.' },
  // The learner 'did not catch the time', so the subtitle does not give it away (review of 10 December 2026).
  's73.a.1': { who: 'receptionist', text: 'Hello, this is City Clinic. Your appointment is on Thursday at ten-thirty with Doctor Rao, room fourteen.', sub: 'Hello, this is City Clinic. Your appointment is on Thursday at … with Doctor Rao, room fourteen.' },
  's73.a.g1.m1': { who: N, text: 'Sorry, what time? Could you please repeat that?' },
  's73.a.g1.m2': { who: N, text: 'Sorry, can you tell me the time again, please?' },
  's73.a.2': { who: 'receptionist', text: 'Ten-thirty. Half past ten.' },
  's73.a.g2.m1': { who: N, text: 'Thursday at ten-thirty. Thank you.' },
  's73.a.g2.m2': { who: N, text: 'So, ten-thirty on Thursday. Thank you.' },
  's73.a.3': { who: 'receptionist', text: 'That is right. Please come ten minutes early.' },
  's73.n.card': { who: N, sub: false, text: 'In this call, you missed the time. So you asked: ‘Sorry, what time?’ Then you said the day and the time back to her: ‘Thursday at ten-thirty.’ This is called repeating to confirm. She said, ‘That is right.’ If you heard it wrong, she can correct you. Say back the key parts: the day, the time or the place. Now try two more.' },
  's73.b.1': { who: 'supervisor', style: 'fast', text: 'Put the boxes behind the counter and the bags in front of the door.' },
  's73.b.g1.m1': { who: N, text: 'Sorry, could you please speak a bit slowly?' },
  's73.b.g1.m2': { who: N, text: 'Sorry, can you say it slowly, please?' },
  's73.b.2': { who: 'supervisor', style: 'slow', text: 'The boxes, behind the counter. The bags, in front of the door.' },
  's73.b.g2.m1': { who: N, text: 'The boxes behind the counter, the bags in front of the door. Thank you.' },
  's73.b.g2.m2': { who: N, text: 'So the boxes go behind the counter, and the bags go in front of the door. Thank you.' },
  's73.b.3': { who: 'supervisor', text: 'Yes. Thank you.' },
  // A scooter horn covers 'the temple'. The subtitle must not give the covered words away.
  's73.c.1': { who: 'neighbour', text: 'The medical shop is just past the temple, across from the bank.', sub: 'The medical shop is just past … [scooter horn] …, across from the bank.', compose: { before: 'The medical shop is just past', masked: 'the temple,', after: 'across from the bank.' } },
  's73.c.g1.m1': { who: N, text: 'Sorry, just past what?' },
  's73.c.g1.m2': { who: N, text: 'Sorry, past which place?' },
  's73.c.2': { who: 'neighbour', text: 'The temple. Just past the temple.' },
  's73.c.g2.m1': { who: N, text: 'Just past the temple, across from the bank. Thank you.' },
  's73.c.g2.m2': { who: N, text: 'So the shop is just past the temple, opposite the bank. Thank you.' },
  's73.c.3': { who: 'neighbour', text: 'Yes, that is right.' },
  's73.n.end': { who: N, sub: false, text: 'Well done. You asked, listened and repeated to confirm. People who give directions use words like ‘corridor’, ‘walk down’ and ‘door’. Next, let us practise some words that help us follow directions.' },

  // ---------- 7.4 Words Around the Word ----------
  's74.n.intro': { who: N, sub: false, text: 'On her first day, Ananya hears many new words, like ‘corridor’ and ‘queue’. Do you know what they mean? Read the sentence. Look at the words around the new word, and choose its meaning.' },
  's74.n.teach': { who: N, sub: false, text: 'You did not know the word ‘corridor’, but ‘walk down’ and ‘door’ helped you. When you do not know a word, do not stop. Look at the words around it. They are clues. Guess the meaning, and check that it makes sense in the sentence. Let us try four more sentences.' },
  's74.sent.1': { who: N, sub: false, text: 'Walk down the corridor. Room 12 is the third door on the left.' },
  's74.sent.2': { who: N, sub: false, text: 'There is a long queue at the bank. Please wait for your turn.' },
  's74.sent.3': { who: N, sub: false, text: 'The temple is a good landmark. Everyone in the area knows it.' },
  's74.sent.4': { who: N, sub: false, text: 'Room 12 is next to the Accounts Office. You pay your fees there.' },
  's74.sent.5': { who: N, sub: false, text: 'The Library is opposite the canteen. Students buy tea and food there.' },
  's74.word.excuse-me': { who: N, sub: false, text: 'excuse me' },
  's74.word.repeat': { who: N, sub: false, text: 'repeat' },
  's74.word.slowly': { who: N, sub: false, text: 'slowly' },
  's74.word.corridor': { who: N, sub: false, text: 'corridor' },
  's74.word.queue': { who: N, sub: false, text: 'queue' },
  's74.word.landmark': { who: N, sub: false, text: 'landmark' },
  's74.word.just-past': { who: N, sub: false, text: 'just past' },
  's74.word.behind': { who: N, sub: false, text: 'behind' },
  's74.word.in-front-of': { who: N, sub: false, text: 'in front of' },
  's74.word.across-from': { who: N, sub: false, text: 'across from' },

  // ---------- 7.5 Say It Another Way ----------
  's75.n.intro': { who: N, sub: false, text: 'Ananya did not understand Meera, because Meera spoke too fast. So Meera said it again in another way. She spoke slowly, used fewer words, and pointed down the corridor. Then Ananya understood. Sometimes people do not understand you. Saying the same words again, louder, does not help. Use different words, add a place or a detail, and ask, ‘Is that clear?’ Let us practise.' },
  's75.a.dp1': { who: 'delivery', text: 'Hello, I have your parcel. I am near the market. Where is your house?' },
  's75.a.dp2': { who: 'delivery', text: 'Which market? I cannot find your house.' },
  's75.a.right': { who: 'delivery', text: 'Okay, I can see the temple. Your house is just past it, with the blue gate. I am coming.' },
  's75.a.wrong.across': { who: 'delivery', text: 'I am across from the temple, but I cannot see a blue gate. Where is your house?' },
  's75.a.wrong.behind': { who: 'delivery', text: 'I am behind the temple, but I cannot see a blue gate. Where is your house?' },
  's75.n.teach': { who: N, sub: false, text: 'Did you see? You did not say the same words again. You said the key word, ‘vegetable market’. You added a place word, ‘just past the temple’, and a detail, ‘blue gate’. Then you checked: ‘Is that clear?’ Use this checklist. Use short, simple words. Say the key word clearly. Add a place or a detail. Show or point if you can. Check that the other person understands. Now say it yourself.' },
  's75.b.shop1': { who: 'shopkeeper', text: 'This one?' },
  's75.b.shop2': { who: 'shopkeeper', text: 'Ah, the phone charger behind the counter. Here it is.' },
  's75.b.m1': { who: N, text: 'A phone charger, Type-C. It is behind the counter, in front of the red box. Is that clear?' },
  's75.b.m2': { who: N, text: 'I need a Type-C phone charger. It is on the shelf behind the counter, just in front of the red box. Is that clear?' },
  's75.c.auto1': { who: 'autodriver', text: 'Kahan? Where?', sub: 'Where?' }, // 'Kahan?' is heard, not shown
  's75.c.auto2': { who: 'autodriver', text: 'Okay, near the bus stand. Please sit.' },
  's75.c.m1': { who: N, text: 'Gandhi Hospital. It is near the bus stand, across from the petrol pump. Is that clear?' },
  's75.c.m2': { who: N, text: 'I want to go to Gandhi Hospital. It is next to the bus stand, opposite the petrol pump. Is that clear?' },
  's75.n.end': { who: N, sub: false, text: 'Well done. You said it another way, with place words and details. Next, let us learn three small words that join two ideas.' },

  // ---------- 7.6 Join Your Ideas ----------
  's76.n.intro': { who: N, sub: false, text: 'In the last stage, you said things in another way. Joining two ideas is also a way to say things clearly. Ananya and Meera walk to Room 12. On the way, Ananya\'s phone rings. It is her old school friend Sana. Sana also starts college today. Listen to Sana. Find the small words that join her ideas.' },
  's76.sana.call': { who: 'sana', text: 'Hi, Ananya! I reached the bus stand at eight, but the bus was late. I waited and waited. I took an auto because I did not want to be late. I reached on time, and I was so happy! How is your first day at the institute going?' },
  's76.n.teach': { who: N, sub: false, text: '‘And’, ‘but’ and ‘because’ are three small words that join two ideas. ‘And’ adds one more thing: ‘I reached on time, and I was so happy.’ ‘But’ shows a different idea: ‘I reached the bus stand at eight, but the bus was late.’ ‘Because’ gives the reason: ‘I took an auto because I did not want to be late.’ Now help Ananya answer Sana.' },
  's76.sana.q1': { who: 'sana', text: 'How is your first day at the institute going?' },
  's76.sana.q2': { who: 'sana', text: 'Oh no! What did you do then?' },
  's76.sana.q3': { who: 'sana', text: 'Tell me about Meera!' },
  's76.m1a': { who: N, text: 'I went to Room number 2, but it was the wrong room.' },
  's76.m1b': { who: N, text: 'I walked into Room number 2, but it was the wrong room.' },
  's76.m2a': { who: N, text: 'I asked a girl named Meera the way because I did not know where Room 12 was.' },
  's76.m2b': { who: N, text: 'I asked a girl named Meera for help because I could not find Room 12.' },
  's76.m3a': { who: N, text: 'Meera is new, and I am new too.' },
  's76.m3b': { who: N, text: 'Meera is new here, and I am new here as well.' },
  's76.sana.end': { who: 'sana', text: 'I am so happy for you! I have to go now. I will message you later.' },
  // On-Screen Text for 7.6 Screen 6 lists this bridge line as a subtitle, so it is shown.
  's76.n.end': { who: N, text: 'Let us practise more on joining two ideas using joining words.' },

  // ---------- 7.7 Write It Joined ----------
  's77.n.intro': { who: N, sub: false, text: 'After some time, Sana sends a text message. Now let us practise joining two ideas in writing. Reply to Sana as Ananya. Join the two ideas with ‘and’, ‘but’ or ‘because’, whichever fits.' },
  // The end card itself shows this line as text, so the narrator clip adds no second copy.
  's77.n.end': { who: N, sub: false, text: 'Ananya and Meera found Room 12. Next, they have to submit their forms.' },
};

/** Subtitle text for a clip, or null when the line is audio only. */
export function subtitleFor(id) {
  const c = CLIPS[id];
  if (!c || c.sub === false) return null;
  return typeof c.sub === 'string' ? c.sub : c.text;
}
