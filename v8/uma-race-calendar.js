(() => {
  const stages = ['','新马级','经典级','古马级'];
  const data = window.umaRaceData;
  const game = data.game;
  const halfLabel = n => n === 1 ? '前半' : '后半';
  const kind = n => !n ? '' : n <= 1400 ? '短距离' : n <= 1800 ? '英里' : n <= 2400 ? '中距离' : '长距离';
  function date(s) {
    const raw = String(s.time || '').normalize('NFKC');
    const m = raw.match(/(?:第\s*([1-3])\s*年.*?|\b(20\d\d)\s*年\s*)?\b(1[0-2]|[1-9])\s*月\s*(前半|后半|上半月?|下半月?|上旬|中旬|下旬|\d{1,2}\s*[日号])?/);
    const explicit = [s.careerStage,s.role,s.time].join(' ');
    const stage = stages.findIndex((v,i)=>i && explicit.includes(v));
    const year = stage > 0 ? stage : Number(m?.[1]) || 0;
    const day = parseInt(m?.[4],10);
    const half = Number.isFinite(day) && day > 0 && day <= 31 ? (day<=15?1:2) : /^[前上]/.test(m?.[4]) ? 1 : /^[后下]/.test(m?.[4]) ? 2 : 0;
    return {year,calendarYear:Number(m?.[2])||0,month:Number(m?.[3])||0,half};
  }
  const isCurrent = (r,d) => r.year===d.year && r.month===d.month && r.half===d.half;
  function eligibility(s,r,staff,d=date(s)) {
    if (!isCurrent(r,d)) {
      if(!d.month) return ['待确认','待确认剧情月份'];
      if(d.year && r.year!==d.year) return ['其他期','本局育成年级不符'];
      if(r.month!==d.month) return ['其他期','不在当前月份'];
      if(!d.year || !d.half)return ['待确认','待确认本局育成年级或日期'];
      return ['其他期',r.half<d.half?'本期已过':'尚未到开放时段'];
    }
    if (staff && (!s.assigned || /^(无|暂无|未定|未签约)$/.test(s.assigned))) return ['观赛','可以起草观赛行动'];
    const log=s.raceLog || [];
    const record=String(s.record||'');
    const debut=log.some(x=>/出道/.test(x.title)) || /出道战(?:已)?完赛|已完成出道战/.test(record);
    const qualified=log.some(x=>x.place===1) || /([1-9]\d*)\s*胜/.test(record);
    const noWin=s.totalWins===0 || /\d+\s*战\s*[·・、，,]?\s*0\s*胜/.test(record) || /未出道|未胜利/.test(record);
    if (!staff && r.grade==='出道' && (debut||qualified)) return ['不符','已完成出道'];
    if (!staff && r.grade==='未胜利' && qualified) return ['不符','已取得首胜'];
    if (!staff && !['出道','未胜利'].includes(r.grade) && !qualified && noWin) return ['不符','需先在出道战或未胜利战取得首胜'];
    const fans = staff ? s.assignedFans : s.fans;
    if (r.fans>0 && Number.isFinite(fans) && fans<r.fans) return ['不符','还差 '+(r.fans-fans).toLocaleString('zh-CN')+' 粉丝'];
    if ((r.fans>0 && !Number.isFinite(fans)) || staff || (r.grade==='未胜利' && !debut) || (!['出道','未胜利'].includes(r.grade) && !qualified)) return ['待确认','可向角色询问出赛条件'];
    return ['符合','可以起草报名'];
  }
  function choice(s,id,staff) {
    const row=game.find(r=>r.id===id);
    if(!row || !isCurrent(row,date(s))) return null;
    const status=eligibility(s,row,staff)[0];
    return status==='不符' ? null : {...row,status};
  }
  function draft(s,r,staff) {
    const title='「'+r.title+'」';
    const who=staff?'我的担当马娘':'我';
    return r.status==='观赛' ? '我想了解'+title+'的观赛安排。' : '请确认'+who+'能否报名本期的'+title+'，并告诉我需要满足的条件。';
  }
  window.umaRaceCalendar=Object.freeze({date,eligibility,choice,draft,stages,halfLabel,kind,isCurrent});
})();
