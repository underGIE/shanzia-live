import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=name=>readFileSync(new URL('../public/modules/intro/'+name,import.meta.url));

function boxes(bytes,start=0,end=bytes.length){
  const found=[];
  for(let pos=start;pos<end;){
    assert(pos+8<=end,'MP4 box header is truncated');
    const size=bytes.readUInt32BE(pos);
    assert(size>=8 && pos+size<=end,'MP4 box exceeds its parent');
    found.push({kind:bytes.toString('ascii',pos+4,pos+8),start:pos+8,end:pos+size});
    pos+=size;
  }
  return found;
}

for(const [name,width,height] of [['kingston-at-dusk.mp4',640,360],['kingston-at-dusk-portrait.mp4',432,540]])test(name+' uses fast-start and contains playable audio and picture',()=>{
  const b=file(name),outer=boxes(b);
  const child=(parent,type)=>boxes(b,parent.start,parent.end).find(v=>v.kind===type);
  assert.equal(outer[0].kind,'ftyp');
  const moov=outer.find(v=>v.kind==='moov'),mdat=outer.find(v=>v.kind==='mdat');
  assert(moov && mdat && moov.end<=mdat.start);
  const kinds=new Set();
  for(const track of boxes(b,moov.start,moov.end).filter(v=>v.kind==='trak')){
    const mdia=child(track,'mdia'),head=child(mdia,'mdhd');
    assert.equal(b[head.start],0);
    const timescale=b.readUInt32BE(head.start+12);
    const duration=b.readUInt32BE(head.start+16)/timescale;
    assert(Math.abs(duration-15)<.1);
    const stsd=child(child(child(mdia,'minf'),'stbl'),'stsd');
    const codec=b.toString('ascii',stsd.start+12,stsd.start+16);
    kinds.add(codec);
    if(codec==='avc1'){
      assert.equal(b.readUInt16BE(stsd.start+40),width);
      assert.equal(b.readUInt16BE(stsd.start+42),height);
    }
  }
  assert.deepEqual(kinds,new Set(['avc1','mp4a']));
  assert(b.length<1024*1024,'Opening video exceeds the 1 MiB budget');
});

test('still poster is available independently of video decoding or autoplay',()=>{
  for(const [name,width,height] of [['harbour-poster.png',640,360],['harbour-portrait.png',432,540]]){
  const poster=file(name);
  assert.equal(poster.toString('ascii',1,4),'PNG');
  assert.equal(poster.readUInt32BE(16),width);
  assert.equal(poster.readUInt32BE(20),height);
  }
});
