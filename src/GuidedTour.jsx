import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

const clamp=(v,min,max)=>Math.max(min,Math.min(v,Math.max(min,max)));
function findTarget(selector){
 return [...document.querySelectorAll(selector)].find(el=>!el.disabled&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
}
export default function GuidedTour({step,index,total,onNext,onPrev,onStop,onSkip,modal=false}){
 const [anchor,setAnchor]=useState(null),[position,setPosition]=useState(null);
 const box=useRef(null),targetRef=useRef(null);
 const callback=useRef(onNext);
 useEffect(()=>{callback.current=onNext},[onNext]);
 useEffect(()=>{
  if(!step)return;
  let alive=true,scheduled=0,marked=null,scrolled=false;
  const clear=()=>{marked?.classList.remove('tour-target');marked=null;targetRef.current=null};
  const refresh=()=>{
   scheduled=0;if(!alive)return;
   const host=modal?document.querySelector('dialog[open]'):document.body;
   if(!host){setAnchor(null);return}
   const el=findTarget(step.selector);
   if(el!==marked){clear();marked=el||null;targetRef.current=marked;marked?.classList.add('tour-target');scrolled=false}
   if(el&&!scrolled){el.scrollIntoView({block:'nearest',inline:'nearest'});scrolled=true}
   const r=el?.getBoundingClientRect();
   const next={host,rect:r?{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}:null};
   setAnchor(old=>old&&old.host===next.host&&JSON.stringify(old.rect)===JSON.stringify(next.rect)?old:next);
  };
  const schedule=()=>{if(!scheduled)scheduled=requestAnimationFrame(refresh)};
  schedule();
  const observer=new MutationObserver(schedule);
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','disabled','hidden','aria-pressed']});
  const click=e=>{if(step.advance==='click'&&targetRef.current?.contains(e.target))callback.current?.()};
  document.addEventListener('click',click,true);
  window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,true);
  return ()=>{alive=false;cancelAnimationFrame(scheduled);observer.disconnect();clear();document.removeEventListener('click',click,true);window.removeEventListener('resize',schedule);window.removeEventListener('scroll',schedule,true)};
 },[step,modal]);
 useEffect(()=>{
  if(!anchor||!box.current)return;
  const measure=()=>{
   const r=anchor.rect,W=window.innerWidth,H=window.innerHeight,b=box.current?.getBoundingClientRect();if(!b)return;
   const w=b.width,h=b.height,gap=18,margin=12;
   let x=W-w-margin,y=H-h-margin,side='none';
   if(r){
    if(r.bottom+gap+h<=H-margin){side='bottom';x=r.left+(r.width-w)/2;y=r.bottom+gap}
    else if(r.top-gap-h>=margin){side='top';x=r.left+(r.width-w)/2;y=r.top-gap-h}
    else if(r.left-gap-w>=margin){side='left';x=r.left-gap-w;y=r.top+(r.height-h)/2}
    else if(r.right+gap+w<=W-margin){side='right';x=r.right+gap;y=r.top+(r.height-h)/2}
    else {side=r.top>H-r.bottom?'top':'bottom';x=r.left+(r.width-w)/2;y=side==='top'?margin:H-h-margin}
   }
   x=clamp(x,margin,W-w-margin);y=clamp(y,margin,H-h-margin);
   const next={x,y,w,h,side,arrow: r?clamp(side==='top'||side==='bottom'?r.left+r.width/2-x:r.top+r.height/2-y,15,side==='top'||side==='bottom'?w-15:h-15):20};
   setPosition(old=>old&&JSON.stringify(old)===JSON.stringify(next)?old:next);
  };
  measure();const ro=new ResizeObserver(measure);ro.observe(box.current);
  window.addEventListener('resize',measure);return()=>{ro.disconnect();window.removeEventListener('resize',measure)};
 },[anchor,step,index]);
 if(!step||!anchor)return null;
 const canNext=index<total-1&&(step.advance==='manual'||step.advance==='click');
 const isOptional=step.selector.includes('report-download')||step.selector.includes('import-template');
 return createPortal(<div ref={box} className={'guided-popover guide-'+(position?.side||'none')} style={{left:position?.x??12,top:position?.y??12,visibility:position?'visible':'hidden','--guide-arrow':(position?.arrow??20)+'px'}} role="region" aria-label="단계별 실습 안내"><div className="guide-header"><span>실습 안내 {index+1}/{total}</span><button type="button" className="guide-close" aria-label="안내 종료" onClick={onStop}>×</button></div><h3>{step.title}</h3><p>{step.text}</p>{!anchor.rect&&<p className="guide-missing">해당 버튼이 보이지 않습니다. 필요한 품목·발주·BOM을 먼저 등록하거나 검색 조건을 확인하세요.</p>}<div className="guide-footer">{index>0&&<button className="guide-btn secondary" type="button" onClick={onPrev}>이전</button>}<button className="guide-btn secondary" type="button" onClick={onSkip}>실습 건너뛰기</button>{canNext&&(step.advance==='manual'||isOptional)&&<button className="guide-btn" type="button" onClick={onNext}>다음</button>}{step.advance==='click'&&!isOptional&&<span>표시된 버튼 클릭</span>}</div></div>,anchor.host);
}
