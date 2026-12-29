import { NextRequest, NextResponse } from 'next/server';
export const runtime = 'nodejs';
const validHex=(s:string)=>/^#?[0-9a-fA-F]{6}$/.test(s);
const normalize=(s:unknown)=>typeof s==='string'&&validHex(s)?'#'+s.replace('#','').toUpperCase():null;
export async function GET(request:NextRequest){
 const params=request.nextUrl.searchParams; const provider=params.get('provider');
 let url:string;
 if(provider==='colormagic'){
  const q=(params.get('q')||'').trim().slice(0,60);
  if(!q) return NextResponse.json({error:'Search term required'},{status:400});
  url='https://colormagic.app/api/palette/search?q='+encodeURIComponent(q);
 }else if(provider==='thecolorapi'){
  const hex=params.get('hex')||'78916D';
  if(!validHex(hex)) return NextResponse.json({error:'Invalid hex'},{status:400});
  url='https://www.thecolorapi.com/scheme?hex='+hex.replace('#','')+'&mode=analogic&count=8';
 }else return NextResponse.json({error:'Invalid provider'},{status:400});
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(8000),next:{revalidate:3600}});
  if(!response.ok) throw new Error('Provider error');
  const data=await response.json();
  let raw:unknown[]=[];
  if(provider==='thecolorapi') raw=Array.isArray(data.colors)?data.colors.map((x:{hex?:{value?:string}})=>x.hex?.value):[];
  else {
   const items=Array.isArray(data)?data:Array.isArray(data.palettes)?data.palettes:Array.isArray(data.results)?data.results:Array.isArray(data.data)?data.data:[];
   raw=items.slice(0,6).flatMap((x:{colors?:unknown[]|string})=>Array.isArray(x.colors)?x.colors:typeof x.colors==='string'?x.colors.split(/[,\s]+/):[]);
  }
  const colors=Array.from(new Set(raw.map(normalize).filter((x):x is string=>!!x))).slice(0,32);
  if(!colors.length) return NextResponse.json({error:'No colours returned'},{status:502});
  return NextResponse.json({colors});
 }catch{return NextResponse.json({error:'Palette provider unavailable'},{status:502});}
}
