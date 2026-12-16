#!/usr/bin/env node
// RHUBARB=/path/to/rhubarb node tools/build-lipsync.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { CLIPS } from '../js/content/clips.js';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const rhubarb=process.env.RHUBARB || 'rhubarb';
const manifest=JSON.parse(readFileSync('assets/manifest.json','utf8'));
const temp=mkdtempSync(join(tmpdir(),'seg7-lipsync-'));
const result={version:1,generator:'Rhubarb Lip Sync 1.14.0, pocketsphinx, GHX',clips:{}};
try {
  for(const [id,clip] of Object.entries(CLIPS)) {
    if(clip.who!=='narrator') continue;
    const entry=manifest.audio[id];
    if(!entry) continue;
    const wav=join(temp,'speech.wav'),text=join(temp,'speech.txt');
    execFileSync('ffmpeg',['-v','error','-y','-i',entry.path,'-ac','1','-ar','16000',wav]);
    writeFileSync(text,clip.text);
    const data=JSON.parse(execFileSync(rhubarb,['-f','json','--extendedShapes','GHX','--dialogFile',text,'--quiet',wav],{maxBuffer:8*1024*1024}));
    result.clips[id]={duration:data.metadata.duration,audioSha256:createHash('sha256').update(readFileSync(entry.path)).digest('hex'),mouthCues:data.mouthCues};
    console.log(`${id}: ${data.mouthCues.length} cues / ${data.metadata.duration}s`);
  }
  mkdirSync('assets/lipsync',{recursive:true});
  writeFileSync('assets/lipsync/narrator.json',JSON.stringify(result)+'\n');
} finally {rmSync(temp,{recursive:true,force:true});}
