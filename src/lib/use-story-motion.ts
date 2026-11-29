import {useEffect,type RefObject} from 'react';

export function useStoryMotion(rootRef:RefObject<HTMLElement|null>,progressRef:RefObject<HTMLDivElement|null>,contentKey:string){
 useEffect(()=>{
  const root=rootRef.current;if(!root)return;
  const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  let observer:IntersectionObserver|undefined,frame=0;
  const targets=[...root.querySelectorAll<HTMLElement>('.story-chapter-heading,.story-station-header,.story-copy-block,.story-station-body>.story-media,.story-diptych,.story-comparison,.story-wanted-poster')];
  const configure=()=>{
   observer?.disconnect();root.dataset.motion=preference.matches?'off':'on';
   targets.forEach(el=>el.classList.remove('story-motion-pending'));
   if(preference.matches||!('IntersectionObserver' in window))return;
   observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
     const el=entry.target as HTMLElement;
     el.classList.remove('story-motion-pending');el.classList.add('story-motion-entered');observer?.unobserve(el);
    }
   },{rootMargin:'0px 0px -24px 0px',threshold:0});
   targets.forEach((el,i)=>{
    el.style.setProperty('--story-stagger',`${Math.min(i%3,2)*70}ms`);
    if(el.classList.contains('story-motion-entered'))return;
    if(el.getBoundingClientRect().top>innerHeight-24){el.classList.add('story-motion-pending');observer?.observe(el);}
   });
  };
  const update=()=>{
   frame=0;
   const bounds=root.getBoundingClientRect();
   const progress=Math.max(0,Math.min(1,-bounds.top/Math.max(1,bounds.height-innerHeight)));
   if(progressRef.current){progressRef.current.style.setProperty('--reading-progress',String(progress));progressRef.current.setAttribute('aria-valuenow',String(Math.round(progress*100)));}
   root.style.setProperty('--hero-drift',preference.matches?'0px':`${Math.max(0,Math.min(28,-bounds.top*.075))}px`);
   const chapters=[...root.querySelectorAll<HTMLElement>('.story-chapter')];
   let active='';for(const chapter of chapters)if(chapter.getBoundingClientRect().top<=innerHeight*.35)active=chapter.id;
   root.querySelectorAll<HTMLAnchorElement>('.story-chapter-nav a').forEach(link=>{
    if(link.hash==='#'+active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
   });
  };
  const requestUpdate=()=>{if(!frame)frame=requestAnimationFrame(update);};
  configure();update();
  const resizeObserver='ResizeObserver' in window?new ResizeObserver(requestUpdate):undefined;resizeObserver?.observe(root);
  window.addEventListener('scroll',requestUpdate,{passive:true});window.addEventListener('resize',requestUpdate);
  const change=()=>{configure();requestUpdate();};preference.addEventListener('change',change);
  return()=>{observer?.disconnect();resizeObserver?.disconnect();cancelAnimationFrame(frame);window.removeEventListener('scroll',requestUpdate);window.removeEventListener('resize',requestUpdate);preference.removeEventListener('change',change);targets.forEach(el=>el.classList.remove('story-motion-pending'));};
 },[rootRef,progressRef,contentKey]);
}
