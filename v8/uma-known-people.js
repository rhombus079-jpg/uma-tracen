(() => {
  const norm = s => String(s ?? '').normalize('NFKC').replace(/\s+/g,'').trim().toLowerCase();
  const displayName = s => String(s||'').split(/[（(／/｜|]/,1)[0].trim();
  const fields = ['姓名','身份','关系','学年班级','宿舍','队伍','训练员','担当马娘','职位','近况','场地适性','距离适性','跑法适性','五维','技能','战绩','粉丝','体力','竞技干劲'];
  const clean = (s,n=180) => typeof s==='string' ? s.replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,n) : '';
  function read(raw) {
    const block=raw.match(/<status\b[^>]*>([\s\S]*?)<\/status\s*>/i)?.[1];
    if(!block)return [];
    const result=[];
    const line=block.match(/^[ \t]*(?:[-*•]\s*)?\*{0,2}人物关系档案\*{0,2}\s*[:：]\s*\*{0,2}(\[[^\r\n]*\])/m)?.[1];
    if(line && line.length<=16000){
      try{
        const values=JSON.parse(line);
        if(Array.isArray(values))for(const item of values.slice(0,40)){
          if(!item||typeof item!=='object')continue;
          const value=Object.fromEntries(fields.map(k=>[k,clean(item[k],k==='姓名'?50:180)]).filter(([,v])=>v && !/^(?:未知|待定|—+)$/.test(v)));
          if(value.姓名 && value.关系)result.push(value);
        }
      }catch{}
    }
    // Older saves only have the legacy bond summary. A real name must accompany a relation.
    const legacy=block.match(/^\s*[^\p{L}\p{N}\r\n]*(?:羁绊关联|羁绊|关系)\s*[:：]\s*([^\r\n]+)/mu)?.[1];
    for(const piece of String(legacy||'').split(/[、；;]/)){
      const m=piece.trim().match(/^([^：:｜|（(]{2,30})\s*[:：｜|（(]\s*(.+?)[）)]?$/u);
      if(m && !/^(?:无|暂无|其他|全校|关系|羁绊|好感|未认识)/.test(m[1]))result.push({姓名:clean(m[1],50),关系:clean(m[2])});
    }
    return result;
  }
  function list(state) {
    const map=new Map(), people=window.umaCharacters;
    for(const turn of state.chatTurns||[]){
      const raw=turn.replies?.[turn.active] || turn.replies?.[0];
      if(!raw)continue;
      for(const row of read(raw)){
        const item=people?.find(row.姓名);
        const key=norm(item?.name||row.姓名);
        if(!key||key===norm(displayName(state.name))||/^(?:无|暂无|陌生人|未识别|未知)$/.test(key))continue;
        const previous=map.get(key);
        // Legacy summaries may follow the richer line in the same response.
        if(previous && Object.keys(row).length===2 && previous.身份)continue;
        map.set(key,{...previous,...row,姓名:item?.name||row.姓名});
      }
    }
    return map;
  }
  function render(root,state) {
    const people=window.umaCharacters, p=window.umaPreview;
    const nodes=[];
    for(const [key,row] of list(state)){
      const item=people.find(row.姓名);
      const a=document.createElement('a'), main=document.createElement('span'), name=document.createElement('strong'), detail=document.createElement('small');
      a.className='known-person';a.href=p.href('profile.html?'+new URLSearchParams({known:key,from:'home'}));
      const src=item&&people.source(item,true);
      if(src){const img=new Image();img.alt='';img.loading='lazy';img.src=src;img.onerror=()=>img.remove();a.append(img);}
      name.textContent=row.姓名;
      detail.textContent=[row.身份,row.关系].filter(Boolean).join(' · ');
      main.append(name,detail);a.append(main);nodes.push(a);
    }
    const empty=document.createElement('p');empty.textContent='暂无已认识的角色。人物在剧情中正式结识后会出现在这里。';
    root.replaceChildren(...(nodes.length?nodes:[empty]));
  }
  window.umaKnownPeople=Object.freeze({list,render,displayName,norm});
})();
