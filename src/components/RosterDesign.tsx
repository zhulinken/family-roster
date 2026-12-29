'use client';
import { useState } from 'react';

export const FACE_ICONS = ['👤','👨🏻','👨🏼','👨🏽','👨🏾','👨🏿','👩🏻','👩🏼','👩🏽','👩🏾','👩🏿','👦🏻','👦🏼','👦🏽','👦🏾','👧🏻','👧🏼','👧🏽','👧🏾','👶🏻','👶🏼','👶🏽','👶🏾','🧒🏻','🧒🏼','🧒🏽','👴🏻','👴🏼','👴🏽','👴🏾','👵🏻','👵🏼','👵🏽','👵🏾','🧑🏻','🧑🏼','🧑🏽','🧑🏾','🧑‍🦳','🧑‍🦰','🧑‍🦱','🧑‍🦲','👨‍🦳','👩‍🦳','👨‍🦰','👩‍🦰','👨‍🦱','👩‍🦱','🧙🏻','🧝🏻','🧑‍🚀','🤖','👽','😊','😎','🐼'];
export const STAMP_OPTIONS = [{ value:'', icon:'◯', label:'None' },{value:'TL',icon:'⭐',label:'TL'},{value:'Extra',icon:'➕',label:'Extra'},{value:'Casual',icon:'🧑‍💼',label:'Casual'}];
export const VIEW_ICONS: Record<string,string> = { month:'🗓️', fortnight:'🔁', week:'📆', day:'📍', year:'🗂️' };

const THEMES: Record<string,string[]> = {
  '素雅 · Subtle':['#D8D5CF','#AEB7B0','#A6B7C5','#C5B7B3','#DDD2BD','#7C8D91','#8E8A9C','#B3C6BD'],
  '自然 · Nature':['#536F57','#78916D','#A6B18B','#C3A67B','#7E9A96','#587E8D','#B7B69B','#D6BBA2'],
  '高雅 · Elegant':['#343D4B','#6B7482','#9A8A79','#B9A995','#6D7770','#A39CB2','#CFBFA9','#7B606B'],
  '韩系 · Korean':['#E9C7C3','#D8B7C7','#C5CCD8','#C7D7C5','#E5D6B9','#B8C8C9','#D9C7B3','#D5C5DB'],
  "Arc'teryx inspired":['#222E29','#526C60','#829789','#B6BBA9','#C8A46C','#A66D52','#495C68','#E0D8C8'],
  '乐高 · Playful':['#E44437','#F2BE3E','#3678BA','#4E9C70','#ED8742','#8D68AD','#D65789','#F3D76D'],
  'Botanical Sage':['#9DC08B','#609966','#40513B','#EDF1D6','#CFE3BA','#B7D597','#798777','#F8EDE3'],
  'Desert Earth':['#D4A373','#FAEDCD','#606C38','#283618','#BC6C25','#EAD7BB','#BCA37F','#F5EBE0'],
  'Sakura Pastel':['#EDAFB8','#F7E1D7','#DEDBD2','#B0C4B1','#4A5759','#F8E8EE','#FDCEDF','#F2BED1'],
  'Coastal Calm':['#7D9D9C','#576F72','#F0EBE3','#E4DCCF','#A8B0AC','#66757A','#33454C','#BFD5ED'],
  'Warm Minimalism':['#F5F1E9','#DCD2BE','#C08A63','#7C8B6D','#3D3A2C','#F4F1EC','#A8998A','#EADFCD'],
  'Soft Lavender':['#EDE7F6','#D1C4E9','#9575CD','#F3E5F5','#B39DDB','#AC87C5','#756AB6','#FFE5E5']
};
function hexToRgb(hex:string){const h=hex.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));}
function blend(hex:string,other:string,t:number){const a=hexToRgb(hex),b=hexToRgb(other);return '#'+a.map((n,i)=>Math.round(n*(1-t)+b[i]*t).toString(16).padStart(2,'0')).join('').toUpperCase();}
export function FacePicker({value,onChange}:{value:string;onChange:(v:string)=>void}){
 return <div role="group" aria-label="Profile icon" className="grid grid-cols-7 sm:grid-cols-9 gap-1.5 max-h-44 overflow-y-auto rounded-xl border border-slate-200 p-2 bg-slate-50">
 {FACE_ICONS.map((icon,i)=><button type="button" key={i} title={`Avatar ${i+1}`} aria-label={`Choose avatar ${i+1}`} aria-pressed={value===icon} onClick={()=>onChange(icon)} className={`h-10 rounded-full text-xl flex items-center justify-center border ${value===icon?'bg-blue-100 border-blue-600 ring-2 ring-blue-200':'bg-white border-slate-200'}`}>{icon}</button>)}
 </div>;
}
export function ColorStudio({value,onChange}:{value:string;onChange:(v:string)=>void}){
 const [theme,setTheme]=useState('素雅 · Subtle');
 const [base,setBase]=useState('#78916D');
 const shades=[blend(base,'#000000',.45),blend(base,'#000000',.25),blend(base,'#000000',.12),base,blend(base,'#FFFFFF',.18),blend(base,'#FFFFFF',.36),blend(base,'#FFFFFF',.55)];
 return <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
  <div className="flex items-center gap-2 justify-between"><label className="text-xs font-semibold" >🎨 Curated palettes</label><div className="flex items-center gap-2"><span className="text-xs font-mono">{value}</span><input aria-label="Custom colour" type="color" value={/^#[0-9a-fA-F]{6}$/.test(value)?value:'#78916D'} onChange={e=>{setBase(e.target.value);onChange(e.target.value);}} className="w-9 h-8 rounded cursor-pointer" /></div></div>
  <select aria-label="Palette theme" value={theme} onChange={e=>setTheme(e.target.value)} className="w-full rounded-lg border px-2 py-2 text-sm bg-slate-50">{Object.keys(THEMES).map(k=><option key={k}>{k}</option>)}</select>
  <div role="group" aria-label="Palette swatches" className="grid grid-cols-8 gap-1.5">{THEMES[theme].map((c,i)=><button key={i} type="button" title={c} aria-label={`Select ${c}`} aria-pressed={value.toLowerCase()===c.toLowerCase()} onClick={()=>{setBase(c);onChange(c)}} style={{backgroundColor:c}} className={`aspect-square rounded-lg border border-black/10 ${value.toLowerCase()===c.toLowerCase()?'ring-2 ring-blue-600 ring-offset-1':''}`}/>)}</div>
  <div className="text-[11px] text-slate-500">Shades ← base colour → tints</div>
  <div role="group" aria-label="Shades and tints" className="grid grid-cols-7 gap-1.5">{shades.map((c,i)=><button type="button" key={i} title={c} aria-label={`Select shade ${i+1}: ${c}`} onClick={()=>onChange(c)} style={{backgroundColor:c}} className={`aspect-square rounded-lg border border-black/10 ${value.toLowerCase()===c.toLowerCase()?'ring-2 ring-blue-600 ring-offset-1':''}`}/>)}</div>
 </div>;
}
