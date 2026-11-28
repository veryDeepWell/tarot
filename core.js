/* Shared data rules. Works in the browser and Node.js. */
(function (scope) {
'use strict';
const positions = ['Ситуация в начале','Сильные стороны','Суть проблемы','Фактор влияния','Скрытые способности','Слабости','Новые возможности','Испытания','Цель'];
const hints = ['Отправная точка вашего пути','То, на что можно опереться','Что требует вашего внимания','Что влияет на происходящее','Потенциал, который ждёт своего часа','То, что сдерживает движение','Двери, которые могут открыться','Урок на вашем пути','То, к чему вы стремитесь'];
const romans = ['0','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX','XXI'];
const suits = ['Жезлы','Кубки','Мечи','Пентакли'];
const ranks = ['Туз','2','3','4','5','6','7','8','9','10','Паж','Рыцарь','Королева','Король'];
function group(name) { return suits.find(s=>name.endsWith(' '+s)) || 'Старшие арканы'; }
function sortNames(names) { const score=n=>group(n)==='Старшие арканы' ? (romans.indexOf(n.split(' ')[0]) < 0 ? 999 : romans.indexOf(n.split(' ')[0])) : 100+suits.indexOf(group(n))*20+ranks.indexOf(n.split(' ')[0]); return [...names].sort((a,b)=>score(a)-score(b)||a.localeCompare(b,'ru')); }
function validate(data) { if (!data || Array.isArray(data) || typeof data!=='object' || !Object.keys(data).length) throw new Error('В файле колоды нет карт.'); for (const [name,card] of Object.entries(data)) { if (!card || typeof card!=='object' || Array.isArray(card)) throw new Error('Некорректная карта: '+name); for(let i=1;i<=9;i++) for(const key of ['pos'+i,'pos'+i+'_rev']) if(typeof card[key]!=='string'||!card[key].trim()) throw new Error('Не найдена трактовка '+key+' у карты «'+name+'».'); } return data; }
function empty() {return Array.from({length:9},()=>({name:'',reversed:false}));}
function restore(value,names) {const seen=new Set();return Array.from({length:9},(_,i)=>{const c=value?.[i];if(!c||!names.includes(c.name)||seen.has(c.name))return {name:'',reversed:false};seen.add(c.name);return {name:c.name,reversed:c.reversed===true};});}
function draw(current,names,allowReverse,random=Math.random) {const next=restore(current,names);const used=new Set(next.map(c=>c.name));const pool=names.filter(n=>!used.has(n));const needed=next.filter(c=>!c.name).length;if(pool.length<needed)throw new Error('В колоде недостаточно карт для расклада.');for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}return next.map(c=>c.name?c:{name:pool.pop(),reversed:allowReverse&&random()<0.5});}
const api={positions,hints,group,sortNames,validate,empty,restore,draw};if(typeof module!=='undefined'&&module.exports)module.exports=api;else scope.TarotCore=api;
})(globalThis);
