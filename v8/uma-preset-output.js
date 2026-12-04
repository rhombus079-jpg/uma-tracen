// Display and field extraction only. The original model message stays in SillyTavern.
(() => {
  const auxiliary='status|special_status|uma_race_result|memory_log|story_driver|combat_driver|lore_search|acg_think|think|analysis|reasoning|wlog|affinity|npc_log|locator|parallel_line_drive|parallel_line|secure_log|selection|world_timeline|anti_protagonist_halo_protocol|butterfly_effect_protocol';
  const tag=new RegExp('<(/?)('+auxiliary+')(?:\\s[^>]*|\\s*)>','gi');
  function split(raw){
    const data=Object.create(null), stack=[];
    let prose='', offset=0, start=0, name='';
    raw=String(raw).replace(/<!--[\s\S]*?(?:-->|$)/g,'');
    for(const m of raw.matchAll(tag)){
      const key=m[2].toLowerCase();
      if(!m[1]){
        if(!stack.length){prose+=raw.slice(offset,m.index);start=m.index+m[0].length;name=key;}
        stack.push(key);
      } else {
        const i=stack.lastIndexOf(key);
        if(i<0)continue;
        stack.length=i;
        if(!stack.length){(data[name]??=[]).push(raw.slice(start,m.index).trim());offset=m.index+m[0].length;}
      }
    }
    if(!stack.length)prose+=raw.slice(offset);
    if(Object.keys(data).length)prose=prose.replace(/^(?:[ \t]*(?:无|暂无|无更新)[ \t]*\r?\n)+/,'');
    prose=prose.replace(/<\/?(?:opening|story_scene)\b[^>]*>/gi,'')
      .replace(/^[ \t]*☆‹[^‹›\r\n]+›[ \t]*\r?\n(?=[^\r\n])/gm,'')
      .replace(/\[赛事卡\|[^\]\r\n]+\][\s\S]*?(?:\[\/赛事卡\]|$)/g,'')
      .replace(/^\s*```(?:xml|html|text)?\s*$|<\/?(?:content|story|narrative|正文)>/gim,'').trim();
    return {prose:stripResult(prose),data,resultText:prose};
  }
  const resultHeader=/^[ \t]*(?:[-#*\s]|⚙️|🏁|🏆)*(?:结果判定|赛果判定|比赛结果|官方成绩|比赛成绩|赛后结算)(?:[^\n]{0,60})$/m;
  const lineRule=/^\s*(?:[-━═─—_*＝=]{3,}|\*\*\s*(?:评价|战术评估|结算|粉丝|经验).*|(?:\*\*\s*)?\d{1,2}\s*(?:着|名)\s*[^。]*)\s*$/;
  function resultBlock(prose){
    const header=resultHeader.exec(prose);
    if(!header)return '';
    const tail=prose.slice(header.index+header[0].length).replace(/^\r?\n/,'').split('\n');
    let rows=0,end=0;
    for(let i=0;i<Math.min(tail.length,22);i++){
      const line=tail[i];
      if(line.trim()&&!lineRule.test(line))break;
      if(/\d{1,2}\s*(?:着|名)/.test(line))rows++;
      end+=line.length+1;
    }
    return rows ? prose.slice(header.index,header.index+header[0].length+1+end) : '';
  }
  function stripResult(prose){
    const block=resultBlock(prose);
    return block ? prose.replace(block,'').replace(/\n(?:[ \t]*\n){2,}/g,'\n\n').trim() : prose;
  }
  const debut = /出道|メイクデビュー|新[馬马](?![級级])/u;
  const maiden = /未[胜勝]利|未冠赛/u;
  function finish(packet,previous,patch,player){
    const incremented=Number.isInteger(patch.races)&&patch.races>(previous.races??0);
    const combat=(packet.data.combat_driver||[]).join('\n');
    const structured=pairs(packet.data.uma_race_result?.at(-1)||'');
    const reported=new Map(structured);
    const placeText=reported.get('名次')||reported.get('最终名次')||'';
    const rank=placeText.match(/^(?:第\s*)?(\d{1,2})\s*(?:名|着)?(?:\s*[/／]\s*\d{1,2}\s*(?:头|頭|名|人|位)?)?$/)?.[1];
    const race=reported.get('赛事名称')||reported.get('比赛名称');
    if(rank && +rank>=1 && +rank<=30 && race && !/^(?:未知|未确认|无|—)$/.test(race)){
      const title=maiden.test(race)?'未胜利战':debut.test(race)?'出道战':race;
      const known=window.umaRaceData?.game?.find(r=>r.title===title);
      const finish=details(packet,previous,patch,{title,place:+rank,story:'正式完赛，第'+rank+'名。',grade:title==='出道战'?'出道':title==='未胜利战'?'未胜利':known?.grade||'剧情赛果'});
      if(incremented || (!Number.isInteger(patch.races) && finish.date && finish.time && finish.fans!==null)) return finish;
      return null;
    }
    if(!incremented)return null;
    const block=resultBlock(packet.resultText);
    const table=block||packet.resultText;
    const norm=s=>s.normalize('NFKC').replace(/鳥/g,'鸟').replace(/[\s*]/g,'');
    const name=norm(player||'').split(/[（(／/]/)[0];
    if(!name)return null;
    let place=null,story='';
    for(const line of table.split('\n')){
      const lineText=norm(line);
      const rows=Array.from(lineText.matchAll(/(?:第)?(\d{1,2})(?:着|名)[:：]?([^\d]*?(?:\d+番)?[^\d]*)(?=\d{1,2}(?:着|名)|$)/g));
      const index=lineText.indexOf(name);
      const row=rows.filter(m=>m.index<index).at(-1);
      const prefix=lineText.slice(0,index).match(/(?:第)?(\d{1,2})(?:着|名)[:：]?(?:\d+番)?[^着名。]{0,18}$/);
      if(index<0||!prefix||!row&&index>40)continue;
      if(!block&&!/(?:着\*\*|马身|馬身|头差|頭差|官方|最终|完赛)/.test(line))continue;
      place=Number(prefix[1]);story=line.replace(/\*\*/g,'').trim();break;
    }
    if(!place){
      for(const line of combat.split('\n')){
        if(!/^\s*(?:官方着顺|着顺|战斗结果|比赛结果|最终名次|我方名次)\s*[:：]/.test(line)||/预测|暂列|未开始|待结算/.test(line))continue;
        const rank=line.replace(/\*\*/g,'').match(/(?:第\s*(\d{1,2})\s*(?:名|着)|(\d{1,2})\s*着)/);
        if(rank){place=Number(rank[1]||rank[2]);story='正式完赛，第'+place+'名。';break;}
      }
    }
    if(!place||place>30)return null;
    const sources=[packet.resultText,combat,previous.goal].filter(Boolean).join('\n');
    const candidate=debut.test(previous.goal||'') ? '出道战' : null;
    const known=window.umaRaceData?.game?.find(r=>r.title.length>2 && r.grade!=='出道' && r.grade!=='未胜利' && sources.includes(r.title));
    const raceHeader=combat.split('\n').find(line=>/^(?:事态类型|赛事名称|赛事|比赛名称)\s*[:：]/.test(line))||'';
    const title=candidate||((/(?:未胜利战|未勝利戦|未冠赛)/.test(raceHeader)||/(?:未胜利战|未勝利戦|未冠赛)/.test(previous.goal||''))?'未胜利战':known?.title)
      ||packet.resultText.match(/[「《]([^」》\n]{2,36}(?:赛|杯|锦标|纪念|赏|战|大赛))[」》]/u)?.[1];
    return title ? details(packet,previous,patch,{title,place,story,grade:candidate?'出道':title==='未胜利战'?'未胜利':known?.grade||'剧情赛果'}) : null;
  }
  function details(packet,previous,patch,finish){
    const raw=[...(packet.data.combat_driver||[]), ...(packet.data.uma_race_result||[])].join('\n');
    const values=new Map(pairs(raw));
    const take=(keys,pattern)=>{
      for(const key of keys){
        const val=values.get(key)?.replace(/\*\*/g,'').trim();
        if(val && pattern.test(val))return val;
      }
      return '';
    };
    const time=take(['完赛用时','比赛用时','走破时钟','走破タイム','完赛时间'],/^(?:\d{1,2}[:分]\s*[0-5]?\d(?:\.\d{1,3})?\s*秒?|\d{1,3}(?:\.\d{1,3})?\s*秒)$/u);
    const final=take(['最后600米','最后 600 米','末段600米','上がり3F','上り3F'],/^[1-9]\d(?:\.\d{1,3})?\s*秒?$/);
    const margin=take(['终点差距','着差','完赛差距'],/^(?:\d+(?:\.\d+)?(?:\s*马身)?|半马身|头差|頭差|首差|颈差|頸差|鼻差|平手|同着|大差)$/);
    const prize=take(['获得奖金','比赛奖金','本场奖金','奖金'],/^\d[\d,.]*(?:亿|万|千)?(?:\s*(?:日元|円|元))?$/);
    const added=take(['新增粉丝','本场新增粉丝','粉丝增量'],/^\+?\d[\d,]*(?:\s*人)?$/);
    const delta=Number.isSafeInteger(previous.fans)&&Number.isSafeInteger(patch.fans)?patch.fans-previous.fans:null;
    const fans=delta!==null&&delta>=0?delta:added?Number(added.replace(/[^\d]/g,'')):null;
    return {...finish,date:patch.time||previous.time||'',time:time||finish.time||'',final:final||finish.final||'',margin:margin||finish.margin||'',prize:prize||finish.prize||'',fans};
  }
  function pairs(block){
    const text=block.normalize('NFKC').replace(/\*\*/g,'');
    const out=[];
    for(const m of text.matchAll(/<([\p{L}][\p{L}\p{N}_]*)\s*>([^<>\n]+)<\/\1\s*>/gu))out.push(m.slice(1));
    for(const line of text.split(/\r?\n/)){
      const m=line.match(/^[^\p{L}\p{N}]*(\p{L}[\p{L}\p{N}_ /／()-]*?)\s*[:：|]\s*(.+?)\s*\|?$/u);
      if(m)out.push(m.slice(1));
    }
    return out;
  }
  function fields(data){
    const map=new Map();
    const location={时间:'时间',当前时间:'时间',日期:'时间',地点:'当前位置',位置:'当前位置',当前位置:'当前位置',当前地点:'当前位置'};
    for(const block of data.locator||[])for(const [key,val] of pairs(block)){
      if(Object.hasOwn(location,key))map.set(location[key],val);
    }
    for(const tag of ['special_status','status'])for(const block of data[tag]||[]){
      for(const [key,val] of pairs(block))map.set(key,val);
    }
    return [...map];
  }
  window.umaPresetOutput=Object.freeze({split,fields,finish,details});
})();
