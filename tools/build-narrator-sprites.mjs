#!/usr/bin/env node
// Pack generated raster artwork; no drawn/procedural replacement mouths.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
process.chdir(fileURLToPath(root));
const dir = 'assets/source/narrator-rig/';
const ff = (args, input) => execFileSync('ffmpeg', ['-v','error', ...args], { input, maxBuffer: 32 * 1024 * 1024 });
const size = path => JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','json',path])).streams[0];
const raw = (path, width, height) => ff(['-i',path,'-vf',`scale=${width}:${height}`,'-f','rawvideo','-pix_fmt','rgba','pipe:1']);
const save = (data, width, height, path) => ff(['-y','-f','rawvideo','-pix_fmt','rgba','-s',`${width}x${height}`,'-i','pipe:0','-frames:v','1',path],data);
const {width:W,height:H} = size('assets/img/narrator.png');
const base = raw(dir+'cutout.png',W,H);
const skin = raw(dir+'mouthless-generated.png',W,H);
// Composite only the edited mouth area, leaving all other original character pixels intact.
for(let y=391;y<478;y++) for(let x=505;x<649;x++) {
  const edge=Math.min(x-505,648-x,y-391,477-y), a=Math.min(1,edge/9), i=(y*W+x)*4;
  for(let k=0;k<3;k++) base[i+k]=Math.round(base[i+k]*(1-a)+skin[i+k]*a);
}
// Remove the original orange decoration, outside the character silhouette.
for(let y=480;y<650;y++) for(let x=880;x<W;x++) base[(y*W+x)*4+3]=0;
save(base,W,H,'assets/img/narrator-rig-base.png');
const {width:SW,height:SH}=size(dir+'mouths-generated.png');
const source=raw(dir+'mouths-generated.png',SW,SH), cw=576,ch=384, atlasW=cw*3, atlasH=ch*3;
const atlas=Buffer.alloc(atlasW*atlasH*4), boxes=[];
for(let n=0;n<9;n++){
  const col=n%3,row=Math.floor(n/3), x0=Math.round(col*SW/3),x1=Math.round((col+1)*SW/3),y0=Math.round(row*SH/3),y1=Math.round((row+1)*SH/3);
  let l=x1,t=y1,r=x0,b=y0;
  for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) if(source[(y*SW+x)*4+3]>120){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
  boxes.push({l,t,r,b});
}
const scale=336/Math.max(...boxes.map(b=>b.r-b.l+1));
for(let n=0;n<9;n++){
  const {l,t,r,b}=boxes[n], width=r-l+1,height=b-t+1;
  const dw=Math.round(width*scale),dh=Math.round(height*scale);
  const sprite=ff(['-i',dir+'mouths-generated.png','-vf',`crop=${width}:${height}:${l}:${t},scale=${dw}:${dh}:flags=lanczos`,'-f','rawvideo','-pix_fmt','rgba','pipe:1']);
  const left=n%3*cw+Math.round((cw-dw)/2), top=Math.floor(n/3)*ch+72;
  for(let y=0;y<dh;y++) sprite.copy(atlas,((top+y)*atlasW+left)*4,y*dw*4,(y+1)*dw*4);
}
save(atlas,atlasW,atlasH,'assets/img/narrator-mouths.png');
const metadata={width:W,height:H,cell:{width:cw,height:ch},columns:3,rows:3,shapes:['A','B','C','D','E','F','G','H','X'],placement:{x:479,y:376,width:192,height:128},source:'Built-in image generation; packed from generated raster mouth art.'};
writeFileSync('assets/lipsync/sprites.json',JSON.stringify(metadata,null,2)+'\n');
console.log('Built narrator base and 1728 × 1152 mouth atlas.');
