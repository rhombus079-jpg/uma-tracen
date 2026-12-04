// Keep the card's existing message iframe mounted during native chat updates.
function bindUmaOverlay(state, chatId) {
  const shell=window.frameElement;
  const doc=shell?.ownerDocument;
  if(!doc || !doc.getElementById('chat'))return null;
  const currentChat=chatId();
  const launcher=doc.createElement('button');
  launcher.type='button';
  launcher.textContent='返回特雷森前端';
  launcher.id='uma-frontend-launcher';
  const close=document.createElement('button');
  close.type='button';
  close.className='uma-frontend-close';
  close.textContent='查看酒馆原生聊天';
  close.hidden=true;
  document.body.prepend(close);
  doc.getElementById(launcher.id)?.remove();
  doc.body.append(launcher);
  const css=doc.createElement('style');
  css.textContent=
    '#uma-frontend-launcher{position:fixed;right:clamp(8px,2vw,24px);bottom:clamp(84px,12vh,135px);z-index:2000;padding:8px 13px;border:1px solid #e8bed8;border-radius:20px;background:#fff0f8;color:#57364f;font:700 14px/1.5 system-ui;cursor:pointer;box-shadow:0 3px 14px #23133265}'+
    '#uma-frontend-launcher[hidden]{display:none!important}'+
    'iframe.uma-frontend-open{position:fixed!important;inset:0!important;margin:auto!important;width:min(1200px,100vw)!important;height:min(960px,100dvh)!important;max-width:none!important;max-height:none!important;z-index:9999!important;border:0!important;border-radius:14px!important;display:block!important;background:#fff3f9!important;box-shadow:0 0 0 100vmax #181020ab!important}';
  doc.head.append(css);
  const innerStyle=document.createElement('style');
  innerStyle.textContent='body.uma-fullscreen{box-sizing:border-box;height:100dvh;margin:0;padding:36px 0 0;background:#fff3f9;overflow:hidden}body.uma-fullscreen #uma-full-app{display:block;width:100%!important;height:100%!important;min-height:0!important;border-radius:0!important}.uma-frontend-close{position:absolute;top:3px;right:9px;padding:4px 10px;border:1px solid #e8bed8;border-radius:14px;background:#fff;color:#57364f;font:700 13px/1.5 system-ui;cursor:pointer}.uma-frontend-close[hidden]{display:none}';
  document.head.append(innerStyle);
  let opened=false, gone=false;
  function setOpen(next){
    if(gone || (next && (chatId()!==currentChat || !shell.isConnected)))return;
    opened=next;
    shell.classList.toggle('uma-frontend-open',next);
    document.body.classList.toggle('uma-fullscreen',next);
    launcher.hidden=next;
    close.hidden=!next;
    if(next)close.focus();
    else launcher.focus();
  }
  launcher.onclick=()=>setOpen(true);
  close.onclick=()=>setOpen(false);
  function check(){
    if(shell.isConnected && chatId()===currentChat)return;
    cleanup();
  }
  function cleanup(){
    if(gone)return;
    gone=true;
    clearInterval(timer);
    shell.classList.remove('uma-frontend-open');
    launcher.remove();
    css.remove();
  }
  const timer=setInterval(check,350);
  addEventListener('pagehide',cleanup,{once:true});
  // On a fresh chat the registration form remains in the first message.
  if(state())setOpen(true);
  return {open:()=>{if(!opened)setOpen(true);}};
}


const umaHostedScript = document.currentScript.src;
async function installUmaSingle(frame, initialPage) {
  const ready=new URL('index.html',umaHostedScript);
  frame.setAttribute('allow','fullscreen; autoplay');
  const files=new Set(['index.html','chat.html','map.html','races.html','hud.html','profile.html','pages.html','detail-standalone.html']);
  const assetUrl=name=>name.startsWith('assets/')?new URL(name,ready).href:name;
  let current=new URL(initialPage,ready).href, epoch=0;
  async function navigate(target){
    const url=new URL(target,current);
    const page=url.pathname.split('/').pop();
    if(url.origin!==ready.origin || !files.has(page))return;
    if(current.split('#')[0]===url.href.split('#')[0] && url.hash!==new URL(current).hash && epoch){
      current=url.href;
      frame.contentWindow.dispatchEvent(new frame.contentWindow.Event('hashchange'));
      return;
    }
    current=url.href;
    const ticket=++epoch;
    try {
      const response=await fetch(new URL(page,ready),{credentials:"omit",referrerPolicy:"no-referrer"});
      if(!response.ok)throw Error('HTTP '+response.status);
      const html=await response.text();
      if(ticket!==epoch)return;
      frame.srcdoc=html.replace(/<head>/i,'<head><base href="'+new URL('.',ready).href+'">');
      frame.hidden=false;
    }catch(error){
      if(ticket!==epoch)return;
      const status=document.querySelector('#uma-full-status');
      status.hidden=false;
      status.textContent='无法打开「'+page+'」：'+error.message+'。请检查网络，或返回酒馆原生聊天。';
      if(epoch===1)throw error;
    }
  }
  const shell=window.frameElement;
  const tavern=window.parent;
  if(shell){
    shell.setAttribute('allow','fullscreen; autoplay');
    shell.setAttribute('allowfullscreen','');
    const css=tavern.document.createElement('style');
    css.id='uma-shell-fullscreen-style';
    css.textContent='#'+CSS.escape(shell.id)+':fullscreen{position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;min-height:0!important;max-width:none!important;max-height:none!important;margin:0!important;border:0!important;border-radius:0!important;background:#fff3f9!important;z-index:2147483647!important}body.uma-shell-fullscreen #uma-full-app{width:100vw!important;height:100dvh!important;min-height:0!important;max-width:none!important;max-height:none!important;border:0!important;border-radius:0!important}';
    tavern.document.head.append(css);
    function sync(){const on=tavern.document.fullscreenElement===shell;document.body.classList.toggle('uma-shell-fullscreen',on);frame.style.width=on?'100vw':'100%';frame.style.height=on?'100dvh':'80vh';frame.style.minHeight=on?'0':'540px';}
    tavern.document.addEventListener('fullscreenchange',sync);
    window.umaRequestFullscreen=()=>shell.requestFullscreen?.();
    window.umaExitFullscreen=()=>tavern.document.fullscreenElement===shell?tavern.document.exitFullscreen?.():undefined;
    addEventListener('pagehide',()=>css.remove(),{once:true});
    sync();
  }
  window.umaSingle=Object.freeze({
    get url(){return current;},
    navigate,
    setUrl(url){const next=new URL(url,current);if(next.origin===ready.origin)current=next.href;},
    asset:assetUrl,
  });
  await navigate(current);
}
(() => {
  const launch = async () => {
    const frame=document.querySelector('#uma-full-app');
    const status=document.querySelector('#uma-full-status');
    const ready=typeof getChatMessages==='function' && typeof getVariables==='function' &&
      typeof insertOrAssignVariables==='function' && typeof createChatMessages==='function' &&
      typeof triggerSlash==='function' && typeof window.SillyTavern?.getCurrentChatId==='function';
    const base=parent.location.origin;
    if (!ready || origin !== base) {
      status.textContent='请更新并启用酒馆助手的前端渲染，然后重新打开角色。';
      return;
    }
    let active=false, generating=false;
    const scope={type:'chat'};
    const chatId=()=>SillyTavern.getCurrentChatId();
    const isOpening=r=>r.role==='user' && (r.extra?.umaFullOpening===true || r.message.startsWith(openingMessage));
    const state=()=> {
      const start=rows().findLast(r=>!r.is_hidden && isOpening(r));
      return start ? start.extra?.umaOpeningSetup || getVariables(scope).uma_full_setup || null : null;
    };
    const rows=()=>getChatMessages('0-{{lastMessageId}}');
    const tailMessage=()=>rows().findLast(r=>r.role!=='system' && !r.is_hidden);
    let generationError='';
    const openingMessage='【特雷森学园 · 前端开局】';
    const openingCommands=['正常开场／随机开始','训练员开场','赛马娘开场','地方转调与升学／开始故事','边缘观察者／开始故事','初任训练员的新生报到日'];
    const marker='【特雷森学园·开场前端】';
    const openingSource=["（说明:正常开场-随机设定）\r\n（时间:以已启用的【时间线】条目为锚点；未启用时随机）\r\n\r\n输入[随机开始]开始故事。\r\n\r\n\r\n  [Location Pool] (随机抽取其一):\r\n  1. **中央特雷森学园·训练场**: [概率 25%] 割草后翻起的青草清香混杂着跑道红砂的微尘；远处起跑机闸门弹开的沉闷金属撞击声；草地与泥地同心圆跑道在晨光下泛着整齐的压痕。难度: ⭐\r\n  2. **中央特雷森学园中央中庭**: [概率 25%] 喷泉池三女神铜像下流动的清澈水声；林荫道两侧银杏叶落地的微响；赶往教学区的马娘们鞋跟叩击花岗岩地面的轻快节拍。难度: ⭐\r\n  3. **特雷森学园·大食堂**: [概率 20%] 刚出炉的胡萝卜面包与特大盛炸猪排饭的浓郁香气；玻璃餐具与餐盘碰撞的嘈杂声；打饭窗口前堆积如山的特盛餐盘。难度: ⭐\r\n  4. **特雷森学园·标准队伍活动室**: [概率 15%] 干燥的白板马克笔气味与旧木桌的微涩感；角落立柜里叠放整齐的备用毛巾与秒表挂绳；窗外偶尔掠过的整齐报时口令。难度: ⭐⭐\r\n  5. **特雷森学园·大体育馆主场馆**: [概率 10%] 挑高人字形钢梁下回荡的脚步回音；吸音木板与橡胶垫特有的微酸气味；工字钢结构缝隙中投下的冷白光束。难度: ⭐⭐\r\n  6. **东京竞马场·普通观众席**: [概率 5%] 绿茵跑道上吹来的潮湿冷风；数万人汇聚在看台上的喧嚣低语与赛事广播预告；开闸前管乐队准备吹响号角的紧张静默。难度: ⭐⭐⭐\r\n  （概率合计 100%）\r\n\r\n  [Identity Pool] (随机抽取其一):\r\n  1. **初出茅庐的中央新人训练员**: 刚取得URA正式执照，被分配到空置活动室，手握空白的队伍登记表。\r\n  2. **新入籍特雷森的无所属赛马娘**: 刚刚完成入学手续，站在开阔的主校区，正适应高密度的竞技氛围。\r\n  3. **学园见习教务辅导员**: 负责协调训练场地预约与设备维护，日常穿行于主校舍与竞训场馆之间。\r\n  4. **外派交流的地方系列赛进修生**: 携带着地方竞跑协会的推荐书，面对中央学园庞大的设施感到些许陌生。\r\n  5. **竞速文娱周刊见习记者**: 佩戴着临时采访证件，带着笔记本与相机在学园许可区域内搜寻赛道动态。\r\n\r\n  [契约/资质 Pool] (随机抽取其一，按闪耀系列赛执教机制命名):\r\n  1. **空白起跑线**: [概率 80%] 处于无担当、无队伍挂靠的孤立阶段，需要在日常选拔与接触中逐步建立互信。\r\n  2. **选拔考查期**: [概率 15%] 处于校内模拟赛或公开展示的重点观察名单中，面临初次评测与状态调校的压力。\r\n  3. **特异适性者**: [概率 5%] 具备罕见的跑法偏向或体格特质，受到个别专业视线的暗中留意，但尚未形成稳定战术体系。\r\n  （概率合计 100%）\r\n\r\n  // AI将在此处执行 [Spawn Roulette]，并根据结果生成以下内容:\r\n  // 1. 描写开场画面：例如\"新人训练员×大运动场跑道\"——玩家角色手握秒表与记录板站在外埒防撞栏旁，晨雾未散的泥地跑道上留着刚刚掠过的深陷蹄印，空气中带着泥土与初冬的微冷；又如\"新入籍赛马娘×三女神广场\"——玩家角色提着行李箱站在喷泉前，马耳微微抖动捕捉着周围喧闹的谈笑声，仰头望向矗立的始祖铜像。\r\n  // 2. 强化感官体验：橡胶缓冲地面的弹性触感、风中飘过的草屑气味、远处发闸箱机械锁扣开合的脆响、阳光穿透高窗落在木质桌椅上的微尘。\r\n  // 3. 时代校验：处于2010年代末现代日本的物质水准，智能手机普及，衣物椅具有马尾开槽与耳部无障碍设计；禁止越过年代出现超前科幻设施，禁止出现违背竞速体育常识的魔幻设定。\r\n  // 4. 禁止当场触发：开场不得立刻缔结担当契约、不得当场开启领域状态、不得直接安排重赏赛事的起跑决战。","（说明:备选开场-新人训练员）\r\n（时间:以已启用的【时间线】条目为锚点；未启用时随机）\r\n\r\n输入[训练员开场]开始故事。\r\n\r\n\r\n  [Identity]: 刚刚通过中央特雷森考核并拿到官方执照的新人训练员 玩家角色。手中拿着印有特雷森学园校徽的入职文件夹、秒表以及空白的选手契约书。\r\n  \r\n  [Location Pool] (随机抽取其一):\r\n  1. **特雷森学园训练员办公室门前**: 磨砂玻璃门内隐约传出秒表的滴答声与争论战术的动静，门牌上写着办公区指引，空气中弥漫着复印纸张与速溶咖啡的气味。\r\n  2. **中央中庭三女神雕像喷泉旁**: 水汽随风微拂，周围不时有穿着学园水手服的赛马娘结伴跑过，耳尖随着欢笑声灵活颤动。\r\n  3. **大运动场跑道观礼台边缘**: 铁栏杆带着微凉触感，开阔的草皮与沙土跑道在眼前铺开，远处正有队伍在进行起跑冲刺测速。\r\n\r\n  [处境与切入点]:\r\n  - 属于无名小卒，名下队伍（Team）空无一人，需要在学园的选拔赛或日常训练中寻找具备相性与潜力的赛马娘。\r\n  - 可能在回廊或办公室附近偶遇同僚（如散漫嚼着棒棒糖的西崎龙、作风凌厉的东条华），或接受理事长秘书骏川手纲的事务性交接。\r\n  \r\n  // 生成要求:\r\n  // 1. 以 玩家角色 作为新人训练员的第一视点切入，描绘踏入中央特雷森学园设施时的真实感受\r\n  // 2. 突出赛马娘世界的特殊生活细节与竞技氛围\r\n  // 3. 禁止直接替 玩家角色 决定搭档人选，留出自主观察与选择的行动空间","（说明:备选开场-新生赛马娘）\r\n（时间:以已启用的【时间线】条目为锚点；未启用时随机）\r\n\r\n输入[赛马娘开场]开始故事。\r\n\r\n\r\n  [Identity]: 拥有奔跑才能与体魄的赛马娘少女 玩家角色。头顶长有灵敏马耳，身后垂着马尾，提着行李箱刚办理完学籍或入寮手续，尚未与任何训练员达成契约。\r\n  \r\n  [Location Pool] (随机抽取其一):\r\n  1. **特雷森学园正门林荫大道**: 提着行李箱站在厚重的铁铸大门前，两侧是盛开的树木，前方通往宏伟的红砖校舍，耳边是风掠过树梢的沙沙声。\r\n  2. **特雷森大运动场外围铁丝网旁**: 泥土与碾碎青草的气味扑鼻而来，隔着防护网能清晰看到内圈跑道上飞驰而过的强力身影，脚下的草皮引发本能的跃跃欲试。\r\n  3. **学园后勤大食堂餐盘回收处旁**: 面对特大号餐盆与堆成小山般的饭菜有些无所适从，四周坐满了食量惊人、活力充沛的同龄赛马娘。\r\n\r\n  [处境与切入点]:\r\n  - 拥有出色的身体机能与奔跑本能，但对中央闪耀系列赛（Twinkle Series）的激烈竞争与繁复战术仍处于适应摸索期。\r\n  - 必须在接下来的模拟赛与日常课程中展现自我，争取进入有潜力的队伍，以胜者舞台（Winning Live）与重赏赛事为长远目标。\r\n  \r\n  // 生成要求:\r\n  // 1. 以赛马娘特有的感官切入（灵敏的耳部听觉捕捉、对跑道地表软硬的触感、对速度的潜意识反应）\r\n  // 2. 展现特雷森学园独特的校园风貌与同龄竞争者的压迫感/活力\r\n  // 3. 停在刚刚站定或驻足观察的时刻，等待 玩家角色 迈出下一步行动","（说明:特殊开场-地方转调与升学）\r\n（时间:以已启用的【时间线】条目为锚点；未启用时随机）\r\n\r\n输入[开始故事]开始属于你的地方突破之路，或输入自定义行动。\r\n\r\n\r\n  [Location Pool] (随机抽取其一):\r\n  1. **中央特雷森学园·正门主干道**: [概率 40%] 宽阔的沥青道路两侧栽植着整齐的榉树；外来接送出租车尾气与冷空气交织；门禁处学园保全人员严谨核验通行证件。难度: ⭐\r\n  2. **特雷森学园·旧制队伍活动室**: [概率 30%] 漆面微剥的单扇木门与转动时微响的门轴；旧式课桌拼凑出的长桌上留有划痕；窗外能远眺主运动场的同心圆跑道。难度: ⭐⭐\r\n  3. **特雷森学园大运动场·深沙阻力道**: [概率 20%] 沉重而松散的厚沙阻滞着每一步踩踏；道旁码放的负重轮胎散发着风化橡胶味；迎面吹来中央草地跑道的草汁气息。难度: ⭐⭐\r\n  4. **地方与中央联络教务处**: [概率 10%] 堆积如山的档案夹与纸张油墨味；打印机运转的轻微嗡鸣；墙上悬挂的各地方赛场与中央赛场换算赛历。难度: ⭐\r\n  （概率合计 100%）\r\n\r\n  [Identity Pool] (随机抽取其一):\r\n  1. **地方移籍中央的推荐赛马娘**: 在地方泥地赛场积累了连胜记录，持转籍推荐书踏入中央学园，面临草地适性与大场面心理的重整。\r\n  2. **地方竞跑协会随行训练员**: 带着地方特雷森的执教心得与观察任务转调中央，需在讲求数据与科学竞训的中央体系里重新立足。\r\n  3. **地方交流项目特派协调员**: 负责跟进地方与中央双轨赛制交流事务，随身携带着厚重的选手履历与赛事备忘录。\r\n\r\n  [适性差距 Pool] (随机抽取其一，按赛道工况与竞技机制命名):\r\n  1. **泥地骨骼与草地壁垒**: [概率 80%] 习惯于深沙与力量对抗的蹬地发力方式，面对中央坚实平整的高速草道需要经历动作结构的大幅调校。\r\n  2. **重赏积分清零压力**: [概率 15%] 虽在地方拥有优胜记录，但在中央闪耀系列赛中必须从基础资格赛重新起步，面临严苛的时间窗口。\r\n  3. **特例发掘考察对象**: [概率 5%] 凭借在地方交流战中展露的过人末脚引起了中央少数队伍的关注，但风格尚未被主流竞训规约完全接纳。\r\n  （概率合计 100%）\r\n\r\n  // AI将在此处执行 [Spawn Roulette]，并根据结果生成以下内容:\r\n  // 1. 描写开场画面：例如\"地方转学生×正门主干道\"——白井幸福提着贴有地方竞马场标签的行李，在清晨的风里跨入特雷森大门，马耳警觉地转向两侧宽敞而陌生的宏伟校舍；又如\"地方训练员×旧制活动室\"——白井幸福推开分配到的老旧活动室木门，将装有地方赛道分析笔记的公文包放在斑驳的木桌上，窗外传来看台方向开闸练习的低沉号角声。\r\n  // 2. 强化感官体验：初冬清晨水泥地面的干燥冰凉、行李滑轮碾过沥青路的沙沙声、远处泥土维护机械的引擎低响、空气中隐约漂浮的热饮与草屑气味。\r\n  // 3. 时代校验：南关东或东海地方系列赛与中央特雷森的制度差异需严谨反映，通信与数据记录依赖现代智能终端，无魔幻超自然突变。\r\n  // 4. 禁止当场触发：开场不得立刻遭遇顶级名门核心队伍的主动招揽、不得当场越级报名GⅠ赛事、不得瞬间抹平场地适应性落差。","（说明:特殊开场-意外驻足的边缘观察者）\r\n（时间:以已启用的【时间线】条目为锚点；未启用时随机）\r\n\r\n输入[开始故事]开始这段不期而遇的旅途，或输入自定义行动。\r\n\r\n\r\n  [Location Pool] (随机抽取其一):\r\n  1. **东府中车站出口与学园通路**: [概率 35%] 电车站闸机的清脆滴答声与列车进站的轨道轰鸣；秋末冬初冷风卷过便利店遮雨棚的塑料拍打声；通往学园的指示标牌伫立在街角。难度: ⭐\r\n  2. **中央特雷森学园·外围林荫防护带**: [概率 30%] 铁丝加固防护网外侧落满枯黄阔叶；泥土路面散发着潮湿腐叶的气味；透过树冠缝隙隐约可见内圈跑道奔跑掠过的修长身影。难度: ⭐⭐\r\n  3. **东京竞马场·下层场外步道**: [概率 20%] 赛前聚集的观众交谈声与贩售热饮的摊位蒸汽；空气中混杂着烤章鱼丸子与报纸油墨的味道；大屏幕方向隐约传来开场军号的试音。难度: ⭐\r\n  4. **学园侧门快递与后勤流转站**: [概率 15%] 纸箱装运与胶带撕拉的尖锐声响；特制大号运动装备箱整齐堆放；来往工勤人员核对签收单的沉稳话语。难度: ⭐\r\n  （概率合计 100%）\r\n\r\n  [Identity Pool] (随机抽取其一):\r\n  1. **初到东京的迷途见习者**: 原本目标并非直接踏入中央赛场，却因路途辗转或意外指引停留在特雷森周边。\r\n  2. **独立自由的竞速器材制作者**: 带着手工打造的试验性蹄铁样品，寻求能够客观验证脚部反馈的边缘工匠。\r\n  3. **无编制的街区自由跑者观察员**: 习惯于民间花式自由赛的野性氛围，首次直面中央正规竞技体系的严整秩序。\r\n  4. **学园设施外聘临时维护工**: 负责赛道平整或器械检修的短期务工人员，得以在距离跑道咫尺之处目睹日常训练。\r\n\r\n  [卷入度 Pool] (随机抽取其一，按社会生态与竞赛边缘机制命名):\r\n  1. **局外旁观者**: [概率 80%] 仅因偶发事件驻足，与特雷森核心师生无任何既成关系，一切需凭借现场行动逐步展开。\r\n  2. **偶遇契机线**: [概率 15%] 手中持有某件与学园内部事务略有关联的物件或委托，构成了接触学园边缘人员的合理由头。\r\n  3. **潜质触动者**: [概率 5%] 自身对奔跑节奏或步态细节有着异于常人的直觉洞察，在无意间注意到了旁人未曾察觉的赛道细节。\r\n  （概率合计 100%）\r\n\r\n  // AI将在此处执行 [Spawn Roulette]，并根据结果生成以下内容:\r\n  // 1. 描写开场画面：例如\"迷途者×东府中出口\"——玩家角色站在人流穿梭的车站外，风吹散了手中的简易地图，街口转角处忽然传来急促而充满韧性的踏地脚步声，伴随着马耳微动、扎着发辫的少女慌张跑过的身影；又如\"器材制作者×外围防护网\"——玩家角色单手搭在冰冷的铁丝网上，目光穿过防风林，望向远处的草地直道，一抹高速切弯的流光带起飞扬的草屑，秒表的滴答声在指间悬停。\r\n  // 2. 强化感官体验：车站排气口的温热气流、初冬街头的微寒触感、金属围网的粗糙锈斑、远处主看台扩音器传来的模糊倒数播报。\r\n  // 3. 时代校验：东京都现代近郊的公共交通与街景，严谨符合现实与设定融合的无障碍细节，禁止出现荒诞非现实技术。\r\n  // 4. 禁止当场触发：开场不得立刻被名校管理层破格录取、不得当场介入正规大赛判决、不得立刻与核心主角群缔结不可分割的深层羁绊。","（说明:特殊处境-初任训练员的新生报到日｜带旧闻的相遇）\r\n（时间:春季新生入学期）\r\n\r\n四月的东京都府中市带着微凉的残风，中央特雷森学园正门前的主干道两侧，初春的榉树与银杏新叶正在晨光里泛起细碎的亮边。拖动滚轮箱的声响、家属与新生的低声告别、以及大门处理事长秘书骏川手纲礼貌而平稳的问好声交织在一起，构成每年开学季固有的喧闹。\r\n\r\n玩家角色 站在主道侧面的树荫下，手中拿着新下发的教工卡与尚未填入任何名字的队伍登记册。登记册扉页的待办栏上，印着今日要见的第一个名字：微小幸福——中等部新生，入队意向待确认。\r\n\r\n这个姓氏让 玩家角色 停了一下。夹在登记册里的，是今早在车站旁旧书摊随手买下的一份泛黄体育报：版面上印着一位名为「微小祝福」的赛马娘在夺下重赏头名后宣布退役、返回乡间的简短报道。报纸用的是“突然隐退”这样的字眼，而 玩家角色 在乡下时就听过另一种说法——她只是安静地退了出去，此后再没出现在任何公开赛事的记录里。\r\n\r\n空气里混合着修剪绿篱留下的青草苦涩气味，以及远处学生食堂排风扇送出的热食香气。视线不远处，身披名门光环的跑者与自信满满的优等生在人群瞩目下从容步入校门，引来围观新生的阵阵低呼。\r\n\r\n然而，在通往新生报到处的指引牌旁，一名身形瘦小、左耳别着四叶草浅绿蝴蝶结的芦毛少女正小心翼翼地避开人流。她抱着有些陈旧的随身布包，低垂着眼帘，每往前迈出半步都要停下确认周围的目光，整个人几乎要缩进行道树投下的狭窄阴影里。当她的视线掠过学园那座高大的金属校门时，耳尖微微下撇，流露出一种仿佛走错了场所的迷茫与局促。\r\n\r\n少女似乎察觉到了不远处的目光，指尖下意识地攥紧了布包的边缘。她停顿了两秒，没有继续后退，反而朝树荫下 玩家角色 的方向挪了半步，抬眼飞快地确认了一次，像是在人流里终于找到了可以开口求助的人。\r\n\r\n而那张侧脸，与夹在登记册里的旧报纸上、那张泛黄的胜者舞台照片，有某种让人无法忽略的相似。\r\n\r\n玩家角色 可以决定接下来的行动。\r\n\r\n 本开局固定登场角色:微小幸福（芦毛·身材娇小·左耳四叶草浅绿蝴蝶结，中等部新生，所属栗东宿舍）。她必然在开场即与玩家角色发生接触，不得替换为路人或临时原创角色。固定身份:刚取得执照的初任训练员（本局同时承担\"知晓旧闻的边缘观察者\"信息位），不使用 [Identity Pool] 与 [Location Pool] 的随机抽取。旧报道中的「微小祝福」是她的母亲——已退役的G1冠军，退役回乡后从未在女儿面前提起过闪耀系列赛事的过往；母女不是同一人，禁止合并，也禁止让少女自称或被称作「微小祝福」。母亲在本局为背景事实、不登场，玩家可主动追查。若游玩者希望以纯\"非训练员／边缘观察者\"身份开局，把正文中「教工卡」「队伍登记册」「入队意向待确认」「报到台」四处替换为「临时通行证」「旧报纸复印件」「旧闻剪贴」「来访登记处」，并把本备注中的固定身份改为\"知晓旧闻的边缘观察者（非马娘、非在籍训练员）\"。备注（供游玩者替换用）:若要换成本局登场的其他马娘，请把正文与本备注中全部「微小幸福」替换为该角色全名，并同步改写外观描写，保持\"她必然在开场与玩家角色接触\"这一条不变。"];

    const placePool=[[["中央特雷森学园·训练场",25],["中央特雷森学园中央中庭",25],["特雷森学园·大食堂",20],["特雷森学园·标准队伍活动室",15],["特雷森学园·大体育馆主场馆",10],["东京竞马场·普通观众席",5]],[["特雷森学园训练员办公室门前",1],["中央中庭三女神雕像喷泉旁",1],["大运动场跑道观礼台边缘",1]],[["特雷森学园正门林荫大道",1],["特雷森大运动场外围铁丝网旁",1],["学园后勤大食堂餐盘回收处旁",1]],[["中央特雷森学园·正门主干道",40],["特雷森学园·旧制队伍活动室",30],["特雷森学园大运动场·深沙阻力道",20],["地方与中央联络教务处",10]],[["东府中车站出口与学园通路",35],["中央特雷森学园·外围林荫防护带",30],["东京竞马场·下层场外步道",20],["学园侧门快递与后勤流转站",15]],[]], identityPool=[[["初出茅庐的中央新人训练员",1,"训练员"],["新入籍特雷森的无所属赛马娘",1,"马娘"],["学园见习教务辅导员",1,"观察者"],["外派交流的地方系列赛进修生",1,"马娘"],["竞速文娱周刊见习记者",1,"观察者"]],[],[],[["地方移籍中央的推荐赛马娘",1,"马娘"],["地方竞跑协会随行训练员",1,"训练员"],["地方交流项目特派协调员",1,"观察者"]],[["初到东京的迷途见习者",1,"观察者"],["独立自由的竞速器材制作者",1,"观察者"],["无编制的街区自由跑者观察员",1,"观察者"],["学园设施外聘临时维护工",1,"观察者"]],[]], traitPool=[[["空白起跑线",80],["选拔考查期",15],["特异适性者",5]],[],[],[["泥地骨骼与草地壁垒",80],["重赏积分清零压力",15],["特例发掘考察对象",5]],[["局外旁观者",80],["偶遇契机线",15],["潜质触动者",5]],[]];
    const pick=pool=>{
      let n=Math.random()*pool.reduce((a,x)=>a+x[1],0);
      return pool.find(x=>(n-=x[1])<0);
    };
    function lottery(s){
      const identity=pick(identityPool[s.opening].filter(x=>!s.role || x[2]===s.role));
      if(identity) {s.role ||= identity[2];s.identityDraw=identity[0];}
      s.place ||= pick(placePool[s.opening])?.[0] || '';
      s.traitDraw=pick(traitPool[s.opening])?.[0] || '';
    }
    const clean=(v,n)=>typeof v==='string' ? v.replace(/[\r\n<>]/g,' ').trim().slice(0,n) : '';
    function setupFrom(data) {
      const out={name:clean(data?.name,36),role:clean(data?.role,20),place:clean(data?.place,50),time:clean(data?.time,50),
        opening:Number(data?.opening),openingLabel:clean(data?.openingLabel,40),timeline:clean(data?.timeline,30)};
      if(!['','马娘','训练员','观察者'].includes(out.role) || !Number.isInteger(out.opening) || out.opening<0 || out.opening>5)
        throw Error('请选择有效的开场和身份。');
      lottery(out);
      for (const key of ['energy','speed','stamina','power','guts','wisdom']) {
        const n=data?.[key]; if(n==null || n==='') continue;
        if(!Number.isInteger(n) || n<0 || n>100) throw Error('开局属性须为 0 至 100 的整数。');
        if(key==='energy' || out.role==='马娘') out[key]=n;
      }
      return out;
    }
    const read=()=>({chatId:chatId(),setup:state(),generating:active||generating,generationError,messages:rows().filter(r=>r.role!=='system' && !r.is_hidden && r.message.trim()!==marker)
      .map(r=>({role:r.role,text:r.message,setup:isOpening(r)}))});
    const generateTurn=async()=>{
      const context=SillyTavern.getContext(), key='uma-tracen-known-people';
      const filter=()=>target===chatId();
      const target=chatId();
      context.setExtensionPrompt(key, "每次回复在现有 <status> 内增加一行「人物关系档案：[...]」，同一行填写合法 JSON 数组，不要用代码围栏。只记录玩家已经正式认识或互动的人，路过、只听说名字或尚未结识的人不列入；没有变化可以填 []。新增或有变化的人至少写姓名、身份、关系；只写已经建立或能从世界书确认的内容。马娘可补充学年班级、宿舍、队伍、训练员、场地适性、距离适性、跑法适性、五维、技能、战绩、粉丝；训练员优先填职位、队伍、担当马娘；其他身份写职位、近况与关系，不要套用马娘属性。所有字段值用字符串。示例：人物关系档案：[{\"姓名\":\"骏川手纲\",\"身份\":\"理事长秘书\",\"关系\":\"刚认识\",\"职位\":\"学园行政\"}]。玩家姓名栏只填显示用姓名，不加身份、读法或学园称呼；育成年级确定后在身份中注明新马级、经典级或古马级，供赛程筛选。\n比赛正式完赛时，在原有状态栏和预设输出之外额外输出一个 <uma_race_result> 块，一行一个字段：赛事名称、名次、完赛用时（例如 1:35.8）、最后600米（秒）、终点差距（例如 1.5马身）、获得奖金（日元）、新增粉丝。以本回合比赛结算为准，日期属于当前时间，不能用作完赛用时；奖金是本场新增金额，粉丝是本场增量。若剧情中正式计时并结算名次，先在本回合确定用时、末段计时、着差和奖金，再用同一组数值填入标签；没有计时或没有确定的字段省略，明确无奖金应填 0 日元，未完赛不得输出此块。正式完赛同时在状态栏更新累计战绩和粉丝。赛前和赛中沿用 [赛事卡|赛前|赛事名称] 或 [赛事卡|赛中|赛事名称] 标记。初次开局须按当前身份初始化原卡状态栏：姓名、身份、日期、所在地、行动、服装、体力、资金、携行及该身份适用的资料、能力和进度。马娘开局的掌握技能、掌握特殊能力和觉醒状态均需列出。确实为零填 0，确实没有填「无」。以后按原角色卡规则更新发生变化的字段；未知信息不要用样例冒充。", 1, 0, false, 0, filter);
      try {await triggerSlash('/trigger await=true');}
      finally {context.setExtensionPrompt(key, '', 1, 0);}
    };
    const handlers={
      read,
      async setup(data) {
        if(state()) throw Error('该会话已有开局，请新建酒馆聊天再开新档。');
        const s=setupFrom(data);
        const stats=[['energy','体力'],['speed','速度'],['stamina','耐力'],['power','力量'],['guts','根性'],['wisdom','智力']]
          .filter(([k])=>s[k]!=null).map(([k,label])=>label+' '+s[k]).join('、');
        const message=[openingMessage,s.name ? '姓名（玩家指定）：'+s.name : '姓名留空：为玩家生成一个符合背景的名字，不套用特别周或其他原作主角。',s.role ? '开局选定身份：'+s.role : '身份留空：从本开场的身份池抽取。','开局：'+s.openingLabel,
          '时间线：'+s.timeline,s.place ? '开局选定地点：'+s.place : '地点留空：按本开场的地点池（含原权重）抽取。',s.time&&'起始日期：'+s.time,
          stats&&'玩家填写的初始数值：'+stats,'原卡开局指令：'+openingCommands[s.opening], '【所选原卡开场规则】\n'+openingSource[s.opening], s.identityDraw&&'抽中的身份细节：'+s.identityDraw,s.traitDraw&&'抽中的开场处境：'+s.traitDraw,'使用前面已抽定的身份、地点与处境，不要重新抽取；表单指定项优先。', '回复格式（优先于开场示例）：'+ "每次续写（包括开局）先写一个完整闭合的 <status> 区块，再写剧情。第一行写 <status>，每项单独一行，使用「字段：实际值」，结束行写 </status>；不要使用代码围栏或注释。不可用「无」代替整块状态。每轮至少写姓名、身份、当前时间、当前位置、体能负荷；时间用本局剧情内日期，体能用0至100%。身份以马娘、训练员或观察者开头，之后可用「·」补充职位。马娘写速度、耐力、力量、根性、智力、竞技干劲、当前粉丝数、当前战绩；训练员或观察者写眼力、指导力、身体素质。属性格式为「当前等级 数字 exp:数字/100」。开局补全对应身份的档案，并遵守世界书的初始等级和属性上限；以后沿用已确认的状态，只随事件更新。保留玩家填写的初值，空项按原卡规则决定。尚未建立的关系可填无，无赛事记录记为0战0胜·0G1。紧接状态写场景，不要替玩家行动。", '立即开始第一幕并初始化完整角色档案；保留玩家已填写的初始数值，其余由你根据原卡规则和所选时间线建立。', '第一条回复必须先写完整的 <status> 状态块，再写剧情正文，包含当前时间、当前位置、当前行动、资金资产、当前服装、随身携行、羁绊关联、掌握技能；马娘还须包含学年班级、所属宿舍、训练员、赛程目标、体能负荷、竞技干劲、五维及EXP、场地适性、距离适性、战术熟练、粉丝、战绩；训练员则使用眼力、指导力、身体素质、居住、担当马娘及备战赛程。无则填无或0，不要留下模板占位符。不要替玩家行动。'].filter(Boolean).join('\n');
        const owner=chatId();
        await createChatMessages([{role:'user',message,extra:{umaFullOpening:true,umaOpeningSetup:s}}],{refresh:'none'});
        if(owner!==chatId())throw Error('已切换聊天，请返回原会话继续开场。');
        insertOrAssignVariables({uma_full_setup:s},scope);
        await SillyTavern.getContext().saveChat();
        if(owner!==chatId())throw Error('已切换聊天，请返回原会话继续开场。');
        await window.umaSingle.navigate('chat.html');

        return true;
      },
      async send(data) {
        if(!state()) throw Error('请先在开局页填写资料。');
        const text=typeof data?.text==='string' ? data.text.trim().slice(0,160) : '';
        if(!text) throw Error('请输入要发送的话。');
        const tail=rows().findLast(r=>r.role!=='system' && !r.is_hidden);
        if(tail?.role==='user'){
          if(isOpening(tail))throw Error('开场还在等回复，请点击「重试回复」。');
          if(data?.replacePending!==true || data?.previous!==tail.message)throw Error('待回复消息已变化，请刷新后重试。');
          if(typeof setChatMessages!=='function')throw Error('当前酒馆助手不支持编辑，请在原生聊天修改。');
          await setChatMessages([{message_id:tail.message_id,message:text}],{refresh:'affected'});
          return true;
        }
        const owner=chatId();
        await createChatMessages([{role:'user',message:text}],{refresh:'none'});
        if(owner!==chatId())throw Error('已切换聊天，请返回原会话继续生成。');

        return true;
      },
      async withdraw(data) {
        const tail=tailMessage();
        if(tail?.role!=='user' || isOpening(tail) || tail.message!==data?.previous) throw Error('待回复消息已变化，请刷新后重试。');
        if(typeof deleteChatMessages!=='function')throw Error('当前酒馆助手不支持撤回，请在原生聊天修改。');
        await deleteChatMessages([tail.message_id],{refresh:'affected'});
        return tail.message;
      },
      async retry() {
        if(!state() || rows().findLast(r=>r.role!=='system' && !r.is_hidden)?.role!=='user') throw Error('没有待回复的消息。');
        return true;
      },
    };
    addEventListener('message',async event=>{
      if(event.origin!==origin || event.source!==frame.contentWindow || event.data?.umaFull!==1) return;
      const {id,method,payload}=event.data;
      if(!Object.hasOwn(handlers,method))return;
      const reply=data=>event.source.postMessage({umaFull:1,id,...data},origin);
      if(method!=='read' && (active || generating)) {reply({error:'酒馆正在处理上一条操作。'});return;}
      const target=chatId();
      if(method!=='read')active=true;
      try {
        const result=await handlers[method](payload);
        if(target!==chatId()) throw Error('酒馆会话已经切换，请重新打开界面。');
        const startGeneration=['setup','send','retry'].includes(method);
        if(startGeneration || method==='withdraw')generationError='';
        if(startGeneration)generating=true;
        reply({result});
        if(startGeneration)setTimeout(async()=>{
          if(target!==chatId()){generating=false;return;}
          try {
            await generateTurn();
            if(target===chatId() && tailMessage()?.role==='user') generationError='本轮没有收到回复。可以重试，或修改刚才的消息后重发。';
          } catch(error) {
            if(target===chatId()) generationError='酒馆生成失败。请检查模型连接，或重试本轮。';
            console.error('特雷森剧情生成失败',error);
          }
          finally {generating=false;}
        },0);
      } catch(error) {reply({error:error.message || '操作未完成，请检查酒馆连接。'});}
      finally {if(method!=='read')active=false;}
    });
    try {
      await installUmaSingle(frame,state()?'hud.html':'index.html');
      status.hidden=true;
    } catch (error) {
      status.textContent='前端加载失败：'+error.message;
    }
  };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',launch,{once:true}); else launch();
})();
