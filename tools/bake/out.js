import * as THREE from 'three';import {MeshoptSimplifier as MS} from 'three/addons/libs/meshopt_simplifier.module.js';
const V=(...a)=>new THREE.Vector3(...a);await MS.ready;
export function simp(P,N,U,T,target,wn=.35,wu=.6,fl=['Permissive']){const n=P.length/3,A=new Float32Array(n*5);for(let i=0;i<n;i++){A[i*5]=N[i*3];A[i*5+1]=N[i*3+1];A[i*5+2]=N[i*3+2];A[i*5+3]=U[i*2];A[i*5+4]=U[i*2+1];}
  return MS.simplifyWithAttributes(new Uint32Array(T),new Float32Array(P),3,A,5,[wn,wn,wn,wu,wu],null,target*3,.05,fl);}
/** Pindahkan titik dari pose asli ke pose ikat game. SRC = sendi asli sisi kiri, shift = geser tulang badan. */
export function rebind(p,nr,si,sw,BN,SRC,AX,LX,YAW,shift){
  const DST={aL:[.215+AX,1.5,0],fL:[.24+AX,1.21,0],hL:[.258+AX,.92,0],eL:[.262+AX,.81,0],tL:[.1+LX,.96,0],kL:[.11+LX,.52,0],nL:[.11+LX,.09,0],zL:[.11+LX,-.03,0]},M={};
  for(const [a,b] of [['aL','fL'],['fL','hL'],['hL','eL'],['tL','kL'],['kL','nL'],['nL','zL']]){const s0=V(...SRC[a]),s1=V(...SRC[b]),d0=V(...DST[a]),d1=V(...DST[b]),u=s1.clone().sub(s0),t=d1.clone().sub(d0),st=t.length()/u.length();u.normalize();t.normalize();
    const K=new THREE.Matrix4().makeTranslation(...d0.toArray()).multiply(new THREE.Matrix4().makeRotationAxis(t,-(YAW[a]||0))).multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(u,t)));
    const R=new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(u,V(0,1,0))),sc=(a==='hL'||a==='nL')?1:st;K.multiply(R.clone().invert()).multiply(new THREE.Matrix4().makeScale(1,sc,1)).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-s0.x,-s0.y,-s0.z));
    M[a]=K;const F=new THREE.Matrix4().makeScale(-1,1,1);M[a[0]+'R']=F.clone().multiply(K).multiply(F);}
  for(const k in shift)M[k]=new THREE.Matrix4().makeTranslation(...shift[k]);
  const MB=BN.map(b=>M[b]),m=p.length/3,p2=new Float32Array(m*3),n2=new Float32Array(m*3),mx=new THREE.Matrix4(),nm=new THREE.Matrix3(),q=V();
  for(let i=0;i<m;i++){mx.elements.fill(0);for(let h=0;h<4;h++)for(let e=0;e<16;e++)mx.elements[e]+=MB[si[i*4+h]].elements[e]*sw[i*4+h]/255;q.fromArray(p,i*3).applyMatrix4(mx).toArray(p2,i*3);nm.getNormalMatrix(mx);q.fromArray(nr,i*3).applyMatrix3(nm).normalize().toArray(n2,i*3);}
  let y0=9;for(let i=0;i<m;i++)if(BN[si[i*4]][0]==='n')y0=Math.min(y0,p2[i*3+1]);for(let i=0;i<m;i++)if(BN[si[i*4]][0]==='n')p2[i*3+1]-=y0*sw[i*4]/255;
  return {p:p2,n:n2};}
/** Lipat jari yang lurus melingkari gagang pedang (gagang sepanjang z di x = .258 + AX). */
export function curl(p,n,si,BN,AX,yk,rho=.034){const gx=.258+AX;for(let i=0;i<p.length/3;i++){const b=BN[si[i*4]];if(!/^h[LR]$/.test(b)||p[i*3+1]>yk)continue;const s=b[1]==='L'?1:-1,x=p[i*3]*s,d=yk-p[i*3+1],t=Math.min(4.1,d/rho/1.25),r=Math.min(.062,Math.max(.018,rho+(x-gx-.012)*.7)),c=Math.cos(t),z=Math.sin(t);p[i*3]=(gx+r*c)*s;p[i*3+1]=yk-.012-r*z;const nx=n[i*3]*s,ny=n[i*3+1];n[i*3]=(nx*c+ny*z)*s;n[i*3+1]=-nx*z+ny*c;}}
/** g = [[awal, jumlah, bahan]], a = [AX, LX] */
export function pack(P,N,U,X,SI,SW,g,a){const m=P.length/3,H=JSON.stringify({v:m,i:X.length,s:!!SI,g,a});if(m>65535)throw Error('terlalu besar');const h=new TextEncoder().encode(H.padEnd(Math.ceil((H.length+4)/4)*4-4,' '));const len=4+h.length+m*6+(m%2?2:0)+m*8+(SI?m*8:0)+X.length*2;const b=new ArrayBuffer(len);new DataView(b).setUint32(0,h.length,true);new Uint8Array(b,4,h.length).set(h);let o=4+h.length;const q=new Int16Array(b,o,m*3);for(let i=0;i<m*3;i++)q[i]=Math.round(P[i]*16000);o+=m*6+(m%2?2:0);const e=new Int8Array(b,o,m*4);for(let i=0;i<m;i++)for(let h=0;h<3;h++)e[i*4+h]=Math.round(N[i*3+h]*127);o+=m*4;const u=new Uint16Array(b,o,m*2);for(let i=0;i<m*2;i++)u[i]=Math.round((U[i]-Math.floor(U[i]))*65535);o+=m*4;if(SI){new Uint8Array(b,o,m*4).set(SI);o+=m*4;new Uint8Array(b,o,m*4).set(SW);o+=m*4;}new Uint16Array(b,o,X.length).set(X);return b;}
export const put=(f,b)=>fetch('/'+f,{method:'PUT',body:b});
export async function tex(f,im,s,ql,fn){let z=im.width;while(z>s*2){const e=document.createElement('canvas');z/=2;e.width=e.height=z;e.getContext('2d').drawImage(im,0,0,z,z);im=e;}const c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,0,0,s,s);if(fn){const d=x.getImageData(0,0,s,s);fn(d.data);x.putImageData(d,0,0);}const b=await new Promise(r=>c.toBlob(r,'image/webp',ql));await put(f+'.jpg',b);return b.size;}
/** Buang titik yang tidak dipakai. */
export function compact(I){const m=new Map(),ids=[],X=[];for(const i of I){let q=m.get(i);if(q===undefined){q=ids.length;m.set(i,q);ids.push(i);}X.push(q);}return [ids,X];}
