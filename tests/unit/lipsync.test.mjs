import test from 'node:test';
import assert from 'node:assert/strict';
import { mouthAt } from '../../js/core/lipsync.js';
const cues=[{start:0,end:0.2,value:'X'},{start:0.2,end:0.5,value:'D'},{start:0.5,end:0.7,value:'A'},{start:0.8,end:1,value:'F'}];
test('selects speech poses at exact boundaries and after seeking backwards',()=>{
  assert.equal(mouthAt(cues,0.2,true),'D');
  assert.equal(mouthAt(cues,0.5,true),'A');
  assert.equal(mouthAt(cues,0.9,true),'F');
  assert.equal(mouthAt(cues,0.3,true),'D');
});
test('rest when paused, stopped, outside a cue or missing timing data',()=>{
  for(const time of [-1,0.75,1,NaN,Infinity]) assert.equal(mouthAt(cues,time,true),'X');
  assert.equal(mouthAt(cues,0.3,false),'X');
  assert.equal(mouthAt(undefined,0.3,true),'X');
  assert.equal(mouthAt([],0.3,true),'X');
  assert.equal(mouthAt([{start:0,end:1,value:'invalid'}],0.3,true),'X');
});

import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {CLIPS} from '../../js/content/clips.js';
test('every recorded narrator clip has current, ordered and bounded mouth cues',()=>{
 const root=new URL('../../',import.meta.url);
 const data=JSON.parse(readFileSync(new URL('assets/lipsync/narrator.json',root)));
 const manifest=JSON.parse(readFileSync(new URL('assets/manifest.json',root)));
 for(const [id,clip] of Object.entries(CLIPS)){
  if(clip.who!=='narrator'||!manifest.audio[id])continue;
  const entry=data.clips[id];assert.ok(entry,`${id}: missing cues`);
  assert.ok(entry.mouthCues.length>0,`${id}: empty cues`);
  assert.equal(entry.audioSha256,createHash('sha256').update(readFileSync(new URL(manifest.audio[id].path,root))).digest('hex'),`${id}: audio changed; rebuild cues`);
  let previous=0;
  for(const cue of entry.mouthCues){assert.ok(cue.start>=previous && cue.end>cue.start && cue.end<=entry.duration+0.01,`${id}: invalid timing`);assert.match(cue.value,/^[A-HX]$/);previous=cue.end;}
 }
});

import {talkPattern, sentenceStarts, OPENNESS, MOUTH_SHAPES} from '../../js/core/lipsync.js';
test('the device-voice talking pattern uses real shapes, holds each 90-150 ms and closes the lips now and then',()=>{
  const steps=Array.from({length:64},(_,i)=>talkPattern(i));
  for(const s of steps){assert.ok(MOUTH_SHAPES.includes(s.shape)&&s.shape!=='X');assert.ok(s.hold>=90&&s.hold<=150,`hold ${s.hold}`);}
  assert.ok(steps.some(s=>s.shape==='A'),'lips meet');
  assert.ok(steps.some((s,i)=>i&&s.shape!==steps[i-1].shape),'shapes change');
  for(const shape of MOUTH_SHAPES) assert.ok(OPENNESS[shape]>=0&&OPENNESS[shape]<=1);
});
test('her words change sentence at the pause in her voice nearest to where each sentence should start',()=>{
  const sentences=['One two three.','Four five six.','Seven eight nine.'];
  const cues=[{start:0,end:.2,value:'X'},{start:.2,end:1.9,value:'C'},{start:1.9,end:2.3,value:'X'},{start:2.3,end:4.6,value:'D'},{start:4.6,end:5,value:'X'},{start:5,end:6.7,value:'B'},{start:6.7,end:7,value:'X'}];
  const at=sentenceStarts(sentences,7,cues);
  assert.equal(at[0],0);
  assert.ok(Math.abs(at[1]-2.1)<1e-9 && Math.abs(at[2]-4.8)<1e-9,JSON.stringify(at));
  const plain=sentenceStarts(sentences,7,null); // no timing data: each sentence's share of the letters
  assert.ok(plain[1]>1.5&&plain[1]<2.6&&plain[2]>plain[1]+0.3,JSON.stringify(plain));
  const one=sentenceStarts(['A.','B.','C.'],3,[{start:1,end:1.4,value:'X'}]); // one pause cannot start two sentences
  assert.ok(one[2]>one[1],JSON.stringify(one));
});
test('the narrator files from Segment 6 are in place: the talking video, its first frame and the drawn sheet',()=>{
  const root=new URL('../../',import.meta.url);
  const video=readFileSync(new URL('assets/vid/narrator-v3.webm',root));
  assert.equal(video.readUInt32BE(0),0x1A45DFA3,'a WebM file');
  const still=readFileSync(new URL('assets/img/narrator-rest.png',root));
  assert.equal(still.toString('latin1',1,4),'PNG');
  assert.deepEqual({w:still.readUInt32BE(16),h:still.readUInt32BE(20)},{w:772,h:672},'the still is the video’s size');
  const sheet=readFileSync(new URL('assets/img/narrator-sheet.webp',root));
  assert.equal(sheet.toString('latin1',8,16),'WEBPVP8X');
  const w=sheet.readUIntLE(24,3)+1,h=sheet.readUIntLE(27,3)+1;
  assert.deepEqual({w,h},{w:4*373,h:4*560},'4 × 4 frames of 373 × 560');
  const src=readFileSync(new URL('js/ui/narrator.js',root),'utf8');
  const closed=src.match(/VIDEO_CLOSED = '([01]+)'/)[1];
  assert.equal(closed.length,8*24,'one mouth mark per frame of the 8-second video');
});
