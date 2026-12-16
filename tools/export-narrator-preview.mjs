#!/usr/bin/env node
// Deterministic sprite compositing with FFmpeg. No video generation model or API.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const id=process.argv[2]||'s71.n.intro';
const timing=JSON.parse(readFileSync('assets/lipsync/narrator.json')).clips[id];
if(!timing)throw new Error(`No narrator cues for ${id}`);
const meta=JSON.parse(readFileSync('assets/lipsync/sprites.json'));
const temp=mkdtempSync(join(tmpdir(),'seg7-render-'));
const ff=args=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args]);
mkdirSync('output/narrator',{recursive:true});
try{
 for(let i=0;i<meta.shapes.length;i++){
  const {width:cw,height:ch}=meta.cell,p=meta.placement;
  const filter=`[1:v]crop=${cw}:${ch}:${i%3*cw}:${Math.floor(i/3)*ch},scale=${p.width}:${p.height}:flags=lanczos[m];[0:v][m]overlay=${p.x}:${p.y}[figure];color=c=0xedf1e9:s=${meta.width}x${meta.height}[bg];[bg][figure]overlay,scale=1080:1350:flags=lanczos,setsar=1[out]`;
  ff(['-i','assets/img/narrator-rig-base.png','-i','assets/img/narrator-mouths.png','-filter_complex',filter,'-map','[out]','-frames:v','1',join(temp,meta.shapes[i]+'.png')]);
 }
 const parts=[];let cursor=0;
 const add=(shape,duration)=>{if(duration>0)parts.push(`file '${shape}.png'\noption framerate 100\nduration ${duration.toFixed(6)}\n`)};
 for(const cue of timing.mouthCues){add('X',cue.start-cursor);add(cue.value,cue.end-cue.start);cursor=cue.end}
 add('X',timing.duration-cursor);parts.push("file 'X.png'\noption framerate 100\n");
 writeFileSync(join(temp,'frames.txt'),parts.join(''));
 const out=resolve('output/narrator/'+id+'.mp4');
 ff(['-f','concat','-safe','0','-i',join(temp,'frames.txt'),'-i',`assets/audio/${id}.mp3`,'-map','0:v','-map','1:a','-vf','fps=30','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-t',String(timing.duration),'-movflags','+faststart',out]);
 console.log(out);
}finally{rmSync(temp,{recursive:true,force:true})}
