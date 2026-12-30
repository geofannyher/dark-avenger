import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const MD=window.MODEL||'w2',HK=MD!=='w2';
export const S=HK?.95:2.0,CX=HK?0:.038,CZ=HK?0:-.08;
/** Ambil semua titik karakter dalam ruang game (tinggi ~1.9, muka +z, tengah 0) beserta warna tekstur. */
export async function raw(){
  const g=await new GLTFLoader().loadAsync('m/'+(window.MODEL||'w2')+'.glb');g.scene.rotation.y=HK?0:-Math.PI/2;g.scene.updateMatrixWorld(true);
  const P=[],N=[],U=[],I=[];let mat;const v=new THREE.Vector3(),nm=new THREE.Matrix3();let ymin=9;
  g.scene.traverse(m=>{if(!m.isMesh)return;mat=m.material;const a=m.geometry.attributes,o=P.length/3;nm.getNormalMatrix(m.matrixWorld);
    for(let i=0;i<a.position.count;i++){v.fromBufferAttribute(a.position,i).applyMatrix4(m.matrixWorld);P.push(v.x,v.y,v.z);ymin=Math.min(ymin,v.y);v.fromBufferAttribute(a.normal,i).applyMatrix3(nm).normalize();N.push(v.x,v.y,v.z);U.push(a.uv.getX(i),a.uv.getY(i));}
    for(const i of m.geometry.index.array)I.push(i+o);});
  for(let i=0;i<P.length;i+=3){P[i]=(P[i]-CX)*S;P[i+1]=(P[i+1]-ymin)*S;P[i+2]=(P[i+2]-CZ)*S;}
  const im=mat.map.image,c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,1024,1024);const D=x.getImageData(0,0,1024,1024).data,C=new Uint8Array(P.length);
  const w=t=>Math.min(1023,Math.max(0,Math.floor((t-Math.floor(t))*1024)));
  for(let i=0;i<P.length/3;i++){const k=(w(U[i*2+1])*1024+w(U[i*2]))*4;C[i*3]=D[k];C[i*3+1]=D[k+1];C[i*3+2]=D[k+2];}
  return {P,N,U,I,C,mat};
}
