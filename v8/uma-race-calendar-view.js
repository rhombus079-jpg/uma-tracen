(() => {
  const p=window.umaPreview, c=window.umaRaceCalendar, data=window.umaRaceData;
  const $=selector=>document.querySelector(selector);
  const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
  const year=$('#race-year'), month=$('#race-month'), half=$('#race-half');
  const grade=$('#race-grade'), surface=$('#race-surface'), distance=$('#race-distance'), status=$('#race-status');
  const search=$('#race-search');
  let auto=true;
  function options(select,values,value) {
    select.replaceChildren(...values.map(([id,label])=>new Option(label,id)));
    if([...select.options].some(o=>o.value===String(value))) select.value=String(value);
  }
  function defaults(d) {
    options(year,[[0,'全部育成年级'],...c.stages.slice(1).map((s,i)=>[i+1,s])],d.year);
    options(grade,[['','全部级别'],...['G1','G2','G3','OP','新马','出道','未胜利'].map(g=>[g,g])],'');
    month.value=String(d.month);
    half.value='0';
    status.value='';
    search.value='';
  }
  function row(r,s,staff,d) {
    const node=el('article','','race'), content=el('div');
    const timing=r.month+'月'+c.halfLabel(r.half);
    content.append(el('strong',r.title),el('p',[c.stages[r.year]+' · '+timing,r.track,r.surface,r.metric?r.metric+' 米':'',c.kind(r.metric)].filter(Boolean).join(' · ')));
    const prerequisite=r.grade==='出道'?'尚未完成出道':r.grade==='未胜利'?'已参加出道战，尚未取得首胜':'已取得首胜';
    content.append(el('p','条件：'+prerequisite+' · '+(r.fans?'粉丝 ≥ '+r.fans.toLocaleString('zh-CN'):'无粉丝门槛'),'hint'));
    const [state,reason]=c.eligibility(s,r,staff,d);
    const label={符合:'可参加',不符:'不可参加',待确认:'资格待确认',其他期:'当前不可参加',观赛:'仅可观赛'}[state];
    content.append(el('p',label+' · '+reason,'hint'));
    const can=c.choice(s,r.id,staff);
    const action=el(can?'a':'span',can?state==='观赛'?'起草观赛':state==='符合'?'起草报名':'咨询资格':label,can?'action':'disabled');
    if(can) action.href=p.href('chat.html?enterRace='+encodeURIComponent(r.id));
    node.append(el('span',r.grade,'badge'),content,action);
    return node;
  }
  function render() {
    const s=p.get(), d=c.date(s);
    if(!s.started){
      if(!window.umaLive?.embedded) window.umaLocation.replace(p.href('index.html'));
      return;
    }
    if(auto){year.value=String(d.year);month.value=String(d.month);}
    const staff=umaCardStatus.nonRunner(s);
    $('#back').href=p.href('hud.html');
    $('#race-period').textContent=[c.stages[d.year] || '育成年级待确认',d.month ? d.month+'月'+(d.half?c.halfLabel(d.half):''):'剧情日期待确认',staff?(s.assigned&&s.assigned!=='无'?'担当 '+s.assigned:'观赛'):(s.name||'')].filter(Boolean).join(' · ');
    const keyword=search.value.normalize('NFKC').trim().toLowerCase();
    const yearly=data.game;
    const rows=yearly.filter(r=>(!+year.value||r.year===+year.value) && (!+month.value||r.month===+month.value)
      && (!+half.value||r.half===+half.value)
      && (!grade.value||r.grade.toUpperCase().replace(/\./g,'')===grade.value.toUpperCase().replace(/\./g,''))
      && (!surface.value||r.surface===surface.value) && (!distance.value||c.kind(r.metric)===distance.value)
      && (!keyword||[r.title,r.track,r.conditions].join(' ').normalize('NFKC').toLowerCase().includes(keyword))
      && (!status.value||c.eligibility(s,r,staff,d)[0]===status.value));
    const groups=new Map();
    for (const r of rows.sort((a,b)=>(a.year||0)-(b.year||0)||a.month-b.month||(a.day||a.half)-(b.day||b.half))){
      const key=c.stages[r.year]+' · '+r.month+'月'+c.halfLabel(r.half);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(r);
    }
    $('#race-count').textContent='共 '+rows.length+' 场';
    const fragment=document.createDocumentFragment();
    for(const [name,items] of groups){
      const section=el('section','','group');
      section.append(el('h2',name),...items.map(r=>row(r,s,staff,d)));
      fragment.append(section);
    }
    if(!rows.length)fragment.append(el('p','所选日期和筛选条件下没有已收录的赛事。试试更换月份或清除条件。','empty'));
    $('#race-groups').replaceChildren(fragment);
  }
  for(let m=1;m<=12;m++)month.append(new Option(m+'月',m));
  defaults(c.date(p.get()));
  $('#race-this-turn').onclick=()=>{auto=true;defaults(c.date(p.get()));surface.value=distance.value='';render();};
  for(const field of [year,month,half]) field.onchange=()=>{auto=false;render();};
  for(const field of [grade,surface,distance,status])field.onchange=render;
  search.oninput=render;
  for(const name of ['pageshow','uma-preview-state-change'])addEventListener(name,render);
  render();
})();
