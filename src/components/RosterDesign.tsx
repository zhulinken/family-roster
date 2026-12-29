'use client';
import { useState } from 'react';

// Use standalone emoji rather than joined sequences that can render as two icons.
export const AVATAR_GROUPS: Record<string,string[]> = {
  'People': ['👤','😀','😃','😄','😁','😆','😅','😂','🙂','😊','😇','🥰','😍','🤩','😎','🤓','🧐','🥳','😴','🤠','👶','🧒','👦','👧','🧑','👨','👩','👴','👵'],
  'Professions': ['👮','👷','💂','🕵','🩺','💊','💉','🍳','📚','🔬','🔧','🛠️','🚀','🎓','💼','🎤'],
  'Animals': ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🐔','🐧','🐦','🦉','🦄','🐙','🐢','🐬','🦋'],
  'Nature': ['🌞','🌝','🌛','⭐','🌟','🌈','☀️','🌻','🌷','🌹','🌺','🌸','🌼','🍀','🌿','🌵','🌲','🍁','🍄','🔥','❄️','🌊'],
  'Symbols': ['❤️','💙','💚','💜','🧡','💛','💎','🎯','🎨','🎵','🎸','⚽','🏀','🏆','🎲','🎮','🚀','✈️','🚲','🚗','⚓','🔔'],
  'Fun': ['🤖','👽','👻','🎃','💀','🤡','👑','🧙','🧚','🧛','🧟','🦸','🦹','🍕','🍉','🍓','🍩','🍪','🧁','🎁','🎈','🎉']
};
const SKIN_TONES = ['🏻','🏼','🏽','🏾','🏿'];
const PEOPLE_BASE = ['👶','🧒','👦','👧','🧑','👨','👩','👴','👵','👮','👷','💂','🕵','🧙','🧚','🧛','🧝','🦸','🦹'];
const HUMAN_FACES = ['😀','😃','😄','😁','😆','😅','😂','🤣','🙂','🙃','😉','😊','😇','🥰','😍','🤩','😘','😗','😚','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤫','🤔','🤐','🤨','😐','😑','😶','😏','😒','🙄','😬','😮','😯','😲','🥱','😴','😷','🤒','🤕','🤠','😎','🤓','🧐','🥳','🥺','😢','😭','😤','😡','🤯','😱'];
// A skin-tone modifier belongs to the same emoji; joined family sequences are excluded.
AVATAR_GROUPS['People'] = Array.from(new Set([...AVATAR_GROUPS['People'], ...HUMAN_FACES,
  ...PEOPLE_BASE.slice(0,9).flatMap(base=>[base,...SKIN_TONES.map(tone=>base+tone)])]));
AVATAR_GROUPS['Professions'] = Array.from(new Set([...AVATAR_GROUPS['Professions'],
  ...PEOPLE_BASE.slice(9).flatMap(base=>[base,...SKIN_TONES.map(tone=>base+tone)]),
  '👨','👩','🧑','🩺','💊','💉','🔬','📚','🍳','🎨','🎓','🎤','💼','🚀','⚖️','🛠️','🚒','🚑','🚓']));
AVATAR_GROUPS['Animals'].push('🐺','🦝','🐗','🐴','🦓','🦒','🐘','🦏','🦛','🐪','🐫','🦙','🐐','🐑','🐿️','🦔','🦇','🐳','🦈','🐊','🦖','🦕','🐝','🐞','🪲','🦀','🦞','🦐','🦑');
AVATAR_GROUPS['Nature'].push('🌱','🌳','🌴','🌾','🍂','🍃','☘️','🌵','🌍','🌎','🌏','🌕','🌙','🌚','🌤️','⛅','🌦️','🌧️','⛈️','🌩️','🌨️','🌪️','🌫️','🌊');
AVATAR_GROUPS['Symbols'].push('🩷','🩵','🩶','🖤','🤍','🤎','💖','💗','💓','💞','💕','💯','✅','☑️','🔆','🔅','🔑','🔒','🎀','🎗️','🏅','🥇','🥈','🥉','🧿');
AVATAR_GROUPS['Fun'].push('🍔','🍟','🌭','🥨','🥐','🥞','🧇','🍿','🍫','🍬','🍭','🍰','🎂','🍦','🧋','☕','🍵','🎪','🎭','🎬','🪄','🪅','🎊','🪩');
export const FACE_ICONS = Array.from(new Set(Object.values(AVATAR_GROUPS).flat()));
export function singleAvatar(icon?:string|null):string {
  const raw=(icon||'👤').trim().split(/\s+/)[0].split('\u200d')[0];
  return raw || '👤';
}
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
  'Autumn Foliage':['#8B3A2B','#B65D3B','#D98C42','#E5B45B','#7C6A3A','#556B2F','#A75B48','#E8D5AD'],
  'Soft Lavender':['#EDE7F6','#D1C4E9','#9575CD','#F3E5F5','#B39DDB','#AC87C5','#756AB6','#FFE5E5']
};
function hexToRgb(hex:string){const h=hex.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));}
function blend(hex:string,other:string,t:number){const a=hexToRgb(hex),b=hexToRgb(other);return '#'+a.map((n,i)=>Math.round(n*(1-t)+b[i]*t).toString(16).padStart(2,'0')).join('').toUpperCase();}
export function FacePicker({value,onChange}:{value:string;onChange:(v:string)=>void}){
 const [group,setGroup]=useState('People');
 return <div className="w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-slate-200 p-2 space-y-2 bg-slate-50">
  <div className="flex w-full min-w-0 max-w-full gap-1 overflow-x-auto overscroll-x-contain pb-1" role="tablist" aria-label="Avatar categories">{Object.keys(AVATAR_GROUPS).map(g=><button type="button" key={g} role="tab" aria-selected={group===g} onClick={()=>setGroup(g)} className={`rounded-lg border px-2 py-1.5 text-xs whitespace-nowrap ${group===g?'bg-blue-100 border-blue-600':'bg-white'}`}>{g}</button>)}</div>
  <div role="group" aria-label={group+' avatars'} className="grid w-full min-w-0 max-w-full grid-cols-5 min-[380px]:grid-cols-6 sm:grid-cols-8 md:grid-cols-9 gap-1 max-h-44 overflow-y-auto overflow-x-hidden">
   {AVATAR_GROUPS[group].map((icon,i)=><button type="button" key={i} title={icon} aria-label={'Choose '+icon} aria-pressed={singleAvatar(value)===icon} onClick={()=>onChange(icon)} className={`min-w-0 w-full aspect-square max-h-10 rounded-full text-lg sm:text-xl flex items-center justify-center border ${singleAvatar(value)===icon?'bg-blue-100 border-blue-600 ring-2 ring-blue-200':'bg-white border-slate-200'}`}>{icon}</button>)}
  </div>
 </div>;
}
const LABELS: Record<string,[string,string,string]> = {
 '素雅 · Subtle':['Subtle','素雅','上品'], '自然 · Nature':['Nature','自然','自然'], '高雅 · Elegant':['Elegant','高雅','エレガント'], '韩系 · Korean':['Korean','韩系','韓国風'], "Arc'teryx inspired":["Outdoor inspired","户外风格","アウトドア風"], '乐高 · Playful':['Playful','乐高风格','ポップ'],
 'Botanical Sage':['Botanical Sage','鼠尾草绿','セージグリーン'], 'Desert Earth':['Desert Earth','沙漠大地','砂漠の大地'], 'Sakura Pastel':['Sakura Pastel','樱花粉彩','桜パステル'], 'Coastal Calm':['Coastal Calm','海岸静谧','海辺の静けさ'], 'Warm Minimalism':['Warm Minimalism','暖调极简','温かなミニマル'], 'Soft Lavender':['Soft Lavender','柔和薰衣草','ラベンダー'], 'Autumn Foliage':['Autumn Foliage','秋日红叶','秋の紅葉']
};
export function ColorStudio({value,onChange,lang='en'}:{value:string;onChange:(v:string)=>void;lang?:'en'|'zh'|'ja'}){
 const [theme,setTheme]=useState(Object.keys(THEMES)[0]);
 const [base,setBase]=useState('#78916D');
 const [query,setQuery]=useState(''); const [remote,setRemote]=useState<string[]>([]);
 const [busy,setBusy]=useState(false); const [error,setError]=useState('');
 const [remoteTitle,setRemoteTitle]=useState('');
 const [coolorsUrl,setCoolorsUrl]=useState(''); const [coolorsColors,setCoolorsColors]=useState<string[]>([]); const [coolorsError,setCoolorsError]=useState('');
 const idx=lang==='zh'?1:lang==='ja'?2:0;
 const t=(en:string,zh:string,ja:string)=>[en,zh,ja][idx];
 const shades=[blend(base,'#000000',.45),blend(base,'#000000',.25),blend(base,'#000000',.12),base,blend(base,'#FFFFFF',.18),blend(base,'#FFFFFF',.36),blend(base,'#FFFFFF',.55)];
 async function load(provider:'colormagic'|'thecolorapi'){
   setBusy(true);setError('');
   try {
     const params=new URLSearchParams({provider, ...(provider==='colormagic'?{q:query.trim()}:{hex:base.replace('#',''),mode:'analogic'})});
     const response=await fetch('/api/palettes?'+params.toString());
     if(!response.ok) throw new Error('Service unavailable');
     const data=await response.json();
     if(!Array.isArray(data.colors)||!data.colors.length) throw new Error('No palettes found');
     setRemote(data.colors);setRemoteTitle(provider==='colormagic'?'ColorMagic':'The Color API');
   } catch {setError(t('Palette service unavailable. Try again later.','调色板服务暂不可用，请稍后重试。','パレットサービスを利用できません。後ほど再試行してください。'));}
   finally {setBusy(false);}
 }
 function importCoolors(){
  setCoolorsError('');
  try {
   const u=new URL(coolorsUrl.trim());
   if(u.protocol!=='https:' || !['coolors.co','www.coolors.co'].includes(u.hostname)) throw Error('Invalid domain');
   const segment=u.pathname.split('/').filter(Boolean).pop()||'';
   const parts=segment.split('-');
   if(parts.length<2||parts.length>10||!parts.every(x=>/^[a-fA-F0-9]{6}$/.test(x))) throw Error('Invalid palette');
   setCoolorsColors(parts.map(x=>'#'+x.toUpperCase()));
  } catch {setCoolorsError(t('Paste a valid Coolors palette URL.','请粘贴有效的 Coolors 调色板链接。','有効なCoolorsパレットURLを入力してください。'));}
 }
 const swatches=(colors:string[])=><div className="grid grid-cols-8 gap-1.5" role="group" aria-label={t('Palette colours','调色板颜色','パレットの色')}>
 {colors.map((c,i)=><button key={i} type="button" title={c} aria-label={t('Select','选择','選択')+' '+c} aria-pressed={value.toLowerCase()===c.toLowerCase()} onClick={()=>{setBase(c);onChange(c)}} style={{backgroundColor:c}} className={`aspect-square min-h-7 rounded-lg border border-black/10 ${value.toLowerCase()===c.toLowerCase()?'ring-2 ring-blue-600 ring-offset-1':''}`}/>)}</div>;
 return <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
 <div className="flex items-center gap-2 justify-between"><label className="text-xs font-semibold">🎨 {t('Curated palettes','精选调色板','厳選パレット')}</label><div className="flex items-center gap-2"><span className="text-xs font-mono">{value}</span><input aria-label={t('Custom colour','自定义颜色','カスタムカラー')} type="color" value={/^#[0-9a-fA-F]{6}$/.test(value)?value:'#78916D'} onChange={e=>{setBase(e.target.value);onChange(e.target.value)}} className="w-9 h-8 rounded cursor-pointer" /></div></div>
 <select aria-label={t('Palette theme','调色板主题','パレットテーマ')} value={theme} onChange={e=>setTheme(e.target.value)} className="w-full rounded-lg border px-2 py-2 text-sm bg-slate-50">{Object.keys(THEMES).map(k=><option key={k} value={k}>{LABELS[k]?.[idx]||k}</option>)}</select>
 {swatches(THEMES[theme])}
 <div className="text-[11px] text-slate-500">{t('Shades ← base colour → tints','深色 ← 基础色 → 浅色','濃い色 ← 基本色 → 淡い色')}</div>
 {swatches(shades)}
 <div className="border-t pt-2 space-y-2">
 <div className="text-xs font-semibold">🎨 Coolors</div>
 <p className="text-[11px] text-slate-500">{t('Browse and search live Coolors palettes in a new tab, then paste a share link.','在新标签页浏览搜索 Coolors 调色板，然后粘贴分享链接。','新しいタブでCoolorsのパレットを検索し、共有リンクを貼り付けてください。')}</p>
 <a href="https://coolors.co/palettes/explore" target="_blank" rel="noopener noreferrer" className="inline-block rounded-lg border px-3 py-2 text-xs font-semibold text-blue-700">{t('Browse / search Coolors ↗','浏览／搜索 Coolors ↗','Coolorsを閲覧・検索 ↗')}</a>
 <div className="flex gap-1"><input type="url" aria-label="Coolors palette URL" className="min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-xs" value={coolorsUrl} onChange={e=>setCoolorsUrl(e.target.value)} placeholder="https://coolors.co/264653-2a9d8f-e9c46a"/><button type="button" onClick={importCoolors} className="rounded-lg bg-slate-100 px-3 text-xs font-semibold">{t('Import','导入','インポート')}</button></div>
 {coolorsError&&<p role="alert" className="text-xs text-rose-600">{coolorsError}</p>}
 {coolorsColors.length>0&&<>{swatches(coolorsColors)}<p className="text-[11px] text-slate-500">{t('Select a colour to apply.','点击颜色应用。','色を選んで適用します。')}</p></>}
 </div>
 <div className="border-t pt-2 space-y-2"><div className="text-xs font-semibold">{t('Online palettes','在线调色板','オンラインパレット')}</div>
 <div className="flex gap-1"><input className="min-w-0 flex-1 rounded border px-2 py-1 text-sm" placeholder={t('Theme e.g. sunset','主题，例如日落','テーマ（夕焼けなど）')} value={query} onChange={e=>setQuery(e.target.value)} /><button disabled={busy||!query.trim()} type="button" onClick={()=>load('colormagic')} className="rounded bg-slate-100 px-2 py-1 text-xs disabled:opacity-40">{t('Search ColorMagic','搜索 ColorMagic','ColorMagic 検索')}</button></div>
 <button disabled={busy} type="button" onClick={()=>load('thecolorapi')} className="rounded bg-slate-100 px-2 py-1 text-xs disabled:opacity-40">{t('Generate harmony from base colour','根据基础色生成协调配色','基本色から調和色を生成')} · The Color API</button>
 {busy&&<div className="text-xs">{t('Loading…','加载中…','読み込み中…')}</div>}{error&&<div role="status" className="text-xs text-rose-600">{error}</div>}
 {remote.length>0&&<><div className="text-xs text-slate-500">{remoteTitle}</div>{swatches(remote)}</>}
 </div></div>;
}
