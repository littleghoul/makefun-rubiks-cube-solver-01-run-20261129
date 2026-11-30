import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const faces = 'URFDLB';
const normal = [[0,1,0], [1,0,0], [0,0,1], [0,-1,0], [-1,0,0], [0,0,-1]];
const right = [normal[1], normal[5], normal[1], normal[1], normal[2], normal[4]];
const down = [normal[2], normal[3], normal[3], normal[5], normal[3], normal[3]];
const range = n => Array.from({length:n}, (_, i) => i);
const dot = (a,b) => a.reduce((s,x,i) => s + x*b[i], 0);
const stickers = range(54).map(i => {
  const f = Math.floor(i/9), row = Math.floor(i%9/3)-1, col = i%3-1;
  return { n:normal[f], p:normal[f].map((v,k) => v + col*right[f][k] + row*down[f][k]) };
});
const stickerIndex = new Map(stickers.map(({n,p}, i) => [n+';'+p, i]));
const solved = Array.from(faces, f => f.repeat(9)).join('');
function turn(v, axis) {
  // Clockwise as seen from the positive tip of the outward normal.
  return axis.map((a,i) => a*dot(axis,v) + v[(i+1)%3]*axis[(i+2)%3] - v[(i+2)%3]*axis[(i+1)%3]);
}
function transform(text, rotate, affected, rename) {
  const result = [];
  stickers.forEach(({n,p}, i) => {
    const dest = affected(p) ? stickerIndex.get(rotate(n)+';'+rotate(p)) : i;
    result[dest] = rename(text[i]);
  });
  return result.join('');
}

// Cyclic corner sticker order makes orientation additive under composition.
const corners = ['UFR','URB','UBL','ULF','DRF','DFL','DLB','DBR'];
const edges = ['UF','UR','UB','UL','DF','DR','DB','DL','FR','FL','BR','BL'];
function pieceReader(names) {
  const slots = names.map(name => {
    const axes = Array.from(name, f => normal[faces.indexOf(f)]);
    const p = range(3).map(k => axes.reduce((s,a) => s+a[k], 0));
    return axes.map(n => stickerIndex.get(n+';'+p));
  });
  const lookup = new Map();
  names.forEach((name,id) => {
    for (let shift=0; shift<name.length; shift++) {
      lookup.set(name.slice(shift)+name.slice(0,shift), [id,shift]);
    }
  });
  return text => slots.map(slot => lookup.get(slot.map(i => text[i]).join('')));
}
const readCorners = pieceReader(corners), readEdges = pieceReader(edges);
function decode(text) {
  const c = readCorners(text), e = readEdges(text);
  return { cp:c.map(p=>p[0]), co:c.map(p=>p[1]), ep:e.map(p=>p[0]), eo:e.map(p=>p[1]) };
}
const oneTurnAnswers = new Map([[solved, '']]);
const suffixes = ['', '2', "'"];
const moves = normal.flatMap((axis,face) => {
  let text = solved;
  return range(3).map(power => {
    text = transform(text, v=>turn(v,axis), p=>dot(p,axis)===1, f=>f);
    oneTurnAnswers.set(text, faces[face]+suffixes[2-power]);
    return decode(text);
  });
});
const all = range(18);
const restricted = all.filter(m => m%3===1 || Math.floor(m/3)%3===0);
const permute = (values, source) => source.map(i=>values[i]);
function orientation(values, base) {
  let code=0;
  for(let i=0;i<values.length-1;i++) code=code*base+values[i];
  return code;
}
function transition(count, alphabet, unpack, update) {
  const table = new Uint16Array(count*alphabet.length);
  for(let i=0;i<count;i++) {
    const state=unpack(i);
    alphabet.forEach((m,j)=>{ table[i*alphabet.length+j]=update(state,moves[m]); });
  }
  return table;
}
function orientationTable(n,base,perm,delta) {
  return transition(base**(n-1),all,code=>{
    const v=new Array(n);
    let sum=0;
    for(let i=n-2;i>=0;i--) { v[i]=code%base; sum+=v[i]; code=Math.floor(code/base); }
    v[n-1]=(base-sum%base)%base;
    return v;
  },(v,m)=>orientation(m[perm].map((src,i)=>(v[src]+m[delta][i])%base),base));
}
const twist=orientationTable(8,3,'cp','co'), flip=orientationTable(12,2,'ep','eo');
const sliceMask = ep => ep.reduce((mask,id,i)=>mask | (Number(id>=8)<<i),0);
const masks = range(4096).filter(m=>m.toString(2).split('1').length===5).reverse();
const maskIndex = new Map(masks.map((m,i)=>[m,i]));
const slice=transition(495,all,i=>masks[i],(mask,m)=>
  maskIndex.get(m.ep.reduce((s,src,i)=>s | (((mask>>src)&1)<<i),0)));
function rank(p) {
  let code=0;
  for(let i=0;i<p.length;i++) {
    let smaller=0;
    for(let j=i+1;j<p.length;j++) smaller+=Number(p[j]<p[i]);
    code=code*(p.length-i)+smaller;
  }
  return code;
}
function permutationTable(n,field,offset) {
  const count=range(n).reduce((a,i)=>a*(i+1),1);
  return transition(count,restricted,code=>{
    const digits=new Array(n), available=range(n);
    for(let i=1;i<=n;i++) { digits[n-i]=code%i; code=Math.floor(code/i); }
    return digits.map(d=>available.splice(d,1)[0]);
  },(p,m)=>rank(m[field].slice(offset,offset+n).map(i=>p[i-offset])));
}
const cornerPerm=permutationTable(8,'cp',0), edgePerm=permutationTable(8,'ep',0);
const middlePerm=permutationTable(4,'ep',8);

// Exact BFS distances in a pair of projected coordinates bound the remaining depth.
function distances(left,right,width) {
  const stride=right.length/width, size=left.length/width*stride;
  const depth=new Uint8Array(size).fill(255), queue=new Uint32Array(size);
  let head=0,tail=1;
  depth[0]=0;
  while(head<tail) {
    const id=queue[head++], a=Math.floor(id/stride)*width, b=(id%stride)*width;
    for(let j=0;j<width;j++) {
      const next=left[a+j]*stride+right[b+j];
      if(depth[next]===255) { depth[next]=depth[id]+1; queue[tail++]=next; }
    }
  }
  return depth;
}
const twistSlice=distances(twist,slice,18), flipSlice=distances(flip,slice,18);
const cornersMiddle=distances(cornerPerm,middlePerm,10), edgesMiddle=distances(edgePerm,middlePerm,10);
const faceOf=all.map(m=>Math.floor(m/3));
// Opposite faces commute; retain one order for each adjacent opposite pair.
function allowed(prev,face) { return prev!==face && prev!==face+3; }

function search(cube, upper, allowance, firstOnly=false) {
  let best=null, visits=0;
  const path=[];
  function finish(c,e,s,left,prev) {
    visits++;
    if(cornersMiddle[c*24+s]>left || edgesMiddle[e*24+s]>left) return false;
    if(left===0) { best=path.slice(); upper=best.length; return true; }
    for(let j=0;j<10;j++) {
      const m=restricted[j], face=faceOf[m];
      if(!allowed(prev,face)) continue;
      path.push(m);
      const found=finish(cornerPerm[c*10+j],edgePerm[e*10+j],middlePerm[s*10+j],left-1,face);
      path.pop();
      if(found) return true;
      if(visits>=allowance) break;
    }
    return false;
  }
  function bridge() {
    let cp=cube.cp, ep=cube.ep;
    for(const m of path) { cp=permute(cp,moves[m].cp); ep=permute(ep,moves[m].ep); }
    const c=rank(cp), e=rank(ep.slice(0,8)), s=rank(ep.slice(8));
    const lower=Math.max(cornersMiddle[c*24+s],edgesMiddle[e*24+s]);
    for(let d=lower;d<=18 && d+path.length<upper && visits<allowance;d++) {
      if(finish(c,e,s,d,-1)) break;
    }
  }
  function approach(t,f,s,left,prev) {
    visits++;
    if(twistSlice[t*495+s]>left || flipSlice[f*495+s]>left || path.length+left>=upper) return;
    if(left===0) { bridge(); return; }
    for(const m of all) {
      if(!allowed(prev,faceOf[m])) continue;
      path.push(m);
      approach(twist[t*18+m],flip[f*18+m],slice[s*18+m],left-1,faceOf[m]);
      path.pop();
      if(visits>=allowance || upper<=14 || (firstOnly && best)) break;
    }
  }
  const t=orientation(cube.co,3), f=orientation(cube.eo,2), s=maskIndex.get(sliceMask(cube.ep));
  for(let d=Math.max(twistSlice[t*495+s],flipSlice[f*495+s]);d<=12 && visits<allowance && d<upper;d++) {
    approach(t,f,s,d,-1);
    if(upper<=14 || (firstOnly && best)) break;
  }
  return best;
}
function solve(text) {
  if(oneTurnAnswers.has(text)) return oneTurnAnswers.get(text);
  let best=null, view=text;
  const rotate=([x,y,z])=>[z,x,y];
  const rename=f=>faces[normal.findIndex(n=>dot(n,rotate(normal[faces.indexOf(f)]))===1)];
  const faceMap=Array.from(faces);
  for(let axis=0;axis<3;axis++) {
    const candidate=search(decode(view), best?.length ?? 32, 12000000);
    if(candidate) best=candidate.map(m=>faceMap.indexOf(faces[faceOf[m]])*3+m%3);
    if(best && best.length<=14) break;
    view=transform(view,rotate,()=>true,rename);
    for(let i=0;i<6;i++) faceMap[i]=rename(faceMap[i]);
  }
  // Complete the two-phase search if none of the bounded passes found a solution.
  if(best===null) best=search(decode(text),32,Infinity,true);
  if(best===null) throw new Error('No solution found');
  let replay=text;
  for(const m of best) {
    const axis=normal[faceOf[m]];
    for(let k=0;k<=m%3;k++) replay=transform(replay,v=>turn(v,axis),p=>dot(p,axis)===1,f=>f);
  }
  if(replay!==solved) throw new Error('Solution replay failed');
  return best.map(m=>faces[faceOf[m]]+suffixes[m%3]).join(' ');
}
const input=process.env.MAKEFUN_INPUT_DIR ?? '/input';
const output=process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
for(let i=1;i<=10;i++) {
  const id='i'+String(i).padStart(3,'0');
  const answer=solve(readFileSync(join(input,id,'cube.txt'),'utf8').trim());
  mkdirSync(join(output,id),{recursive:true});
  writeFileSync(join(output,id,'solution.txt'),answer+'\n');
}
