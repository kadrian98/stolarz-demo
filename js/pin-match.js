// Automatyczne dopasowanie pinezek po wgraniu zdjęcia z innej perspektywy.
const GW=256,GH=144;
async function gray(src){const im=await load(src),c=document.createElement('canvas');c.width=GW;c.height=GH;const g=c.getContext('2d');g.drawImage(im,0,0,GW,GH);const a=g.getImageData(0,0,GW,GH).data,o=new Float32Array(GW*GH);for(let i=0;i<o.length;i++)o[i]=.3*a[4*i]+.59*a[4*i+1]+.11*a[4*i+2];return o}
function samp(A,x,y){x=clamp(x,0,GW-1.001);y=clamp(y,0,GH-1.001);const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=y0*GW+x0;return A[i]*(1-fx)*(1-fy)+A[i+1]*fx*(1-fy)+A[i+GW]*(1-fx)*fy+A[i+GW+1]*fx*fy}
function srch(A,B,cx,cy,s,xa,xb,ya,yb,step){
 const T0=56,ox=clamp(cx-T0/2,0,GW-T0),oy=clamp(cy-T0/2,0,GH-T0),T=Math.round(T0*s),N=T*T,t=new Float32Array(N);
 let m=0;for(let j=0;j<T;j++)for(let i=0;i<T;i++){const v=samp(A,ox+i/s,oy+j/s);t[j*T+i]=v;m+=v}
 m/=N;let tn=0;for(let k=0;k<N;k++){t[k]-=m;tn+=t[k]*t[k]}
 const R={sc:-1,s};if(tn<N*16)return R;tn=Math.sqrt(tn);
 for(let y=Math.max(0,ya);y<=Math.min(GH-T,yb);y+=step)for(let x=Math.max(0,xa);x<=Math.min(GW-T,xb);x+=step){
  let sb=0,sbb=0,sab=0;for(let j=0;j<T;j++){const r=(y+j)*GW+x,q=j*T;for(let i=0;i<T;i++){const v=B[r+i];sb+=v;sbb+=v*v;sab+=t[q+i]*v}}
  const vb=sbb-sb*sb/N;if(vb<N*16)continue;const sc=sab/(tn*Math.sqrt(vb));
  if(sc>R.sc){R.sc=sc;R.ox=x;R.oy=y;R.x=x+(cx-ox)*s;R.y=y+(cy-oy)*s}}
 return R}
function match(A,B,cx,cy){let b={sc:-1};
 for(const s of[.8,.9,1,1.1,1.25]){const r=srch(A,B,cx,cy,s,0,GW,0,GH,2);if(r.sc>b.sc)b=r}
 if(b.sc<0)return{sc:0,x:cx,y:cy};
 for(const s of[b.s-.04,b.s+.04]){const r=srch(A,B,cx,cy,s,b.ox-3,b.ox+3,b.oy-3,b.oy+3,1);if(r.sc>b.sc)b=r}
 return b}
async function sample(src){const im=await load(src),c=document.createElement('canvas');c.width=1600;c.height=900;const g=c.getContext('2d');g.fillStyle='#777';g.fillRect(0,0,1600,900);
 g.translate(834,428);g.rotate(-.025);g.scale(1.12,1.12);g.drawImage(im,-800,-450,1600,900);return c.toDataURL('image/jpeg',.85)}

