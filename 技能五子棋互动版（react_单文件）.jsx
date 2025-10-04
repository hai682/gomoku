import React, { useState, useEffect } from "react";

// === Constants ===
const SIZE = 15; // 15x15 board
const EMPTY = 0; const BLACK = 1; const WHITE = 2;

// Skill keys
const SKILLS = {
  DUO: "DUO", // 双落
  WALL: "WALL", // 封点
  BOMB: "BOMB", // 清除 2x2
  SWAP1: "SWAP1", // 换位（挪一格）
};

// Game modes
const MODES = {
  ENTERTAINMENT: "娱乐：无禁手",
  COMPETITIVE: "竞技：Swap2 开局",
};

// AI levels
const AI_LEVEL = { NONE: "人人对战", EASY: "人机·简单", MED: "人机·中等", HARD: "人机·困难" };

// Initial EP/CD/usage per skill
const skillConfig = {
  [SKILLS.DUO]: { cost: 2, cd: 2, maxUse: 2, label: "双落" },
  [SKILLS.WALL]: { cost: 1, cd: 1, maxUse: 2, label: "封点" },
  [SKILLS.BOMB]: { cost: 3, cd: 3, maxUse: 2, label: "清除2×2" },
  [SKILLS.SWAP1]: { cost: 2, cd: 2, maxUse: 2, label: "换位" },
};

// SVG Icons (inline, simple)
const IconDuo = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5"><circle cx="8" cy="12" r="4"/><circle cx="16" cy="12" r="4"/></svg>
);
const IconWall = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5"><path d="M3 7h18v2H3zM3 11h10v2H3zM15 11h6v2h-6zM3 15h18v2H3z"/></svg>
);
const IconBomb = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5"><path d="M13 10l2-2 3 3-2 2a7 7 0 11-3-3z"/></svg>
);
const IconSwap = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5"><path d="M7 7h10l-3-3m3 13H7l3 3"/></svg>
);

// Utility helpers
const clone2D = (b) => b.map(row => row.slice());
const inBounds = (x, y) => x >= 0 && x < SIZE && y >= 0 && y < SIZE;

function countThrough(board, x, y, dx, dy, color){
  let cnt = 1;
  let i=x+dx, j=y+dy; while(inBounds(i,j) && board[j][i]===color){cnt++; i+=dx; j+=dy;}
  i=x-dx; j=y-dy; while(inBounds(i,j) && board[j][i]===color){cnt++; i-=dx; j-=dy;}
  return cnt;
}
function isWin(board, x, y, color) {
  const dirs = [[1,0],[0,1],[1,1],[1,-1]];
  return dirs.some(([dx,dy]) => countThrough(board, x, y, dx, dy, color) >= 5);
}

function emptyBoard(){
  return Array.from({length: SIZE}, () => Array(SIZE).fill(EMPTY));
}

function initialSkillState(){
  const make = ()=>({ EP:0, uses:{}, cd:{} });
  const s1 = make(), s2 = make();
  for(const k of Object.keys(SKILLS)){
    s1.uses[k]=0; s1.cd[k]=0; s2.uses[k]=0; s2.cd[k]=0;
  }
  return { [BLACK]: s1, [WHITE]: s2 };
}

// Swap2 state machine
const SWAP2_PHASE = {
  NONE: 0,
  STEP_A: 1,
  STEP_B_WAIT_WHITE_SWAP: 2,
  STEP_C: 3,
  STEP_D_WAIT_FINAL_SWAP: 4,
  NORMAL: 5,
};

// === AI helpers ===
function listEmpty(board){
  const arr=[]; for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) if(board[y][x]===EMPTY) arr.push({x,y});
  return arr;
}
function findWinningMove(board, color){
  for(const {x,y} of listEmpty(board)){
    const b=clone2D(board); b[y][x]=color; if(isWin(b,x,y,color)) return {x,y};
  }
  return null;
}
function heuristic(board, color){
  const opp = color===BLACK?WHITE:BLACK;
  const score = (c)=>{
    let best=0; for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) if(board[y][x]===c){
      best=Math.max(best,
        countThrough(board,x,y,1,0,c),
        countThrough(board,x,y,0,1,c),
        countThrough(board,x,y,1,1,c),
        countThrough(board,x,y,1,-1,c));
    } return best; };
  return score(color) - score(opp);
}
function mediumAIMove(board, color){
  const opp = color===BLACK?WHITE:BLACK;
  const win = findWinningMove(board,color); if(win) return win;
  const block = findWinningMove(board,opp); if(block) return block;
  const empties = listEmpty(board);
  const center = (p)=> -(Math.abs(p.x-(SIZE-1)/2)+Math.abs(p.y-(SIZE-1)/2));
  empties.sort((a,b)=> center(b)-center(a));
  return empties[0]||null;
}
function hardAIMove(board, color){
  const opp = color===BLACK?WHITE:BLACK;
  let best=null, bestScore=-Infinity;
  const empties = listEmpty(board);
  const centerBias = (p)=> -(Math.abs(p.x-(SIZE-1)/2)+Math.abs(p.y-(SIZE-1)/2));
  empties.sort((a,b)=> centerBias(b)-centerBias(a));
  const candidates = empties.slice(0,30);
  for(const m of candidates){
    const b1 = clone2D(board); b1[m.y][m.x]=color; if(isWin(b1,m.x,m.y,color)) return m;
    let worst=Infinity; const oppMoves=listEmpty(b1).slice(0,30);
    for(const om of oppMoves){ const b2=clone2D(b1); b2[om.y][om.x]=opp; const score=heuristic(b2,color); if(score<worst) worst=score; }
    if(worst>bestScore){ bestScore=worst; best=m; }
  }
  return best || mediumAIMove(board,color);
}
function chooseMoveByDifficulty(board, color, level){
  if(level===AI_LEVEL.EASY) { const e=listEmpty(board); return e[Math.floor(Math.random()*e.length)]||null; }
  if(level===AI_LEVEL.MED) return mediumAIMove(board, color);
  return hardAIMove(board, color);
}

function aiChooseSkill({ board, color, skills }){
  const opp = color===BLACK?WHITE:BLACK;
  const s = skills[color];
  const canUse = (key)=> s.EP>=skillConfig[key].cost && s.cd[key]===0 && s.uses[key] < skillConfig[key].maxUse;
  // prefer DUO if a two-move force exists
  if(canUse(SKILLS.DUO)){
    for(const {x,y} of listEmpty(board)){
      const b1=clone2D(board); b1[y][x]=color; if(findWinningMove(b1,color)) return {skill:SKILLS.DUO};
    }
  }
  const oppWin = findWinningMove(board, opp);
  if(oppWin && canUse(SKILLS.WALL)) return {skill:SKILLS.WALL, target:oppWin};
  return null;
}

// === Component ===
export default function App(){
  // main states
  const [board, setBoard] = useState(emptyBoard());
  const [current, setCurrent] = useState(BLACK);
  const [winner, setWinner] = useState(EMPTY);
  const [mode, setMode] = useState(MODES.ENTERTAINMENT);
  const [aiLevel, setAiLevel] = useState(AI_LEVEL.NONE);
  const [humanColor, setHumanColor] = useState(BLACK); // 新增：玩家选择执黑/执白

  // skills & walls
  const [skills, setSkills] = useState(initialSkillState());
  const [activeSkill, setActiveSkill] = useState(null); // { key, stage, data }
  const [wallCell, setWallCell] = useState(null); // {x,y, owner}
  const [duoPending, setDuoPending] = useState(0); // 0/1/2 本回合剩余可落子数（双落）

  // Swap2 state
  const [swapPhase, setSwapPhase] = useState(SWAP2_PHASE.NONE);
  const [swapAPlaced, setSwapAPlaced] = useState({ B:0, W:0 });
  const [swapCToPlace, setSwapCToPlace] = useState(2);

  // Toast
  const [toasts, setToasts] = useState([]);
  function toast(msg){ const id=Math.random().toString(36).slice(2); setToasts(t=>[...t,{id,msg}]); setTimeout(()=> setToasts(t=>t.filter(x=>x.id!==id)), 2000); }

  // ===== Lifecycle & Turn start =====
  function reset(){
    const fresh = initialSkillState();
    // 白方开局 +1 EP 补偿（规则）
    fresh[WHITE].EP = Math.min(3, fresh[WHITE].EP + 1);
    setSkills(fresh);
    setBoard(emptyBoard());
    setCurrent(BLACK);
    setWinner(EMPTY);
    setActiveSkill(null);
    setWallCell(null);
    setDuoPending(0);
    if(mode===MODES.COMPETITIVE){
      setSwapPhase(SWAP2_PHASE.STEP_A);
      setSwapAPlaced({B:0,W:0});
      setSwapCToPlace(2);
    } else {
      setSwapPhase(SWAP2_PHASE.NONE);
    }
    // 若 AI 执黑且非 Swap2，开局让 AI 先手
    setTimeout(()=>{
      const aiColor = aiLevel!==AI_LEVEL.NONE ? (humanColor===BLACK?WHITE:BLACK) : null;
      if(aiColor===BLACK && mode===MODES.ENTERTAINMENT){ aiTurnWrapper(); }
    }, 10);
  }
  useEffect(()=>{ reset(); /* on mount */ },[]);
  useEffect(()=>{ reset(); /* when mode / level / side changes */ },[mode, aiLevel, humanColor]);

  // 回合开始：当前方 +1 EP；移除其上回合设置的封点；当前方技能 CD -1
  useEffect(()=>{
    if(winner!==EMPTY) return;
    // 清除由当前方自己设置的封点（封对手一回合）
    if(wallCell && wallCell.owner===current) setWallCell(null);
    // EP +1 上限 3
    setSkills(prev=>{ const p=JSON.parse(JSON.stringify(prev)); p[current].EP=Math.min(3, p[current].EP+1); return p; });
    // CD -1（只在自己的回合减少）
    setSkills(prev=>{ const p=JSON.parse(JSON.stringify(prev)); for(const k of Object.keys(p[current].cd)) if(p[current].cd[k]>0) p[current].cd[k]-=1; return p; });
    // 如果轮到 AI，触发
    const aiColor = aiLevel!==AI_LEVEL.NONE ? (humanColor===BLACK?WHITE:BLACK) : null;
    if(aiColor && current===aiColor && (swapPhase===SWAP2_PHASE.NONE || swapPhase===SWAP2_PHASE.NORMAL)){
      setTimeout(()=> aiTurnWrapper(), 120);
    }
  },[current]);

  // ===== Core actions =====
  function endTurn(){ setCurrent(c=> c===BLACK?WHITE:BLACK); }

  function placeStone(x,y){
    if(winner!==EMPTY) return;
    if(board[y][x]!==EMPTY) return;
    if(wallCell && wallCell.x===x && wallCell.y===y && wallCell.owner!==current) return; // 只封对手
    if(swapPhase!==SWAP2_PHASE.NONE) return handleSwap2Placement(x,y);

    const b = clone2D(board); b[y][x]=current; setBoard(b);
    if(isWin(b,x,y,current)){ setWinner(current); return; }

    if(duoPending===1){ setDuoPending(0); endTurn(); }
    else if(duoPending===2){ setDuoPending(1); }
    else { endTurn(); }
  }

  function activateSkill(key){
    if(winner!==EMPTY) return; if(swapPhase!==SWAP2_PHASE.NONE) return;
    const s = skills[current]; const cfg = skillConfig[key];
    if(s.EP < cfg.cost || s.cd[key]>0 || s.uses[key]>=cfg.maxUse) return;
    setSkills(prev=>{ const p=JSON.parse(JSON.stringify(prev)); p[current].EP-=cfg.cost; p[current].cd[key]=cfg.cd; p[current].uses[key]+=1; return p; });
    switch(key){
      case SKILLS.DUO: setDuoPending(2); toast(`${renderColor(current)} 启动「双落」`); break;
      case SKILLS.WALL: setActiveSkill({ key, stage: "choose_wall" }); toast(`${renderColor(current)} 选择封点`); break;
      case SKILLS.BOMB: setActiveSkill({ key, stage: "choose_2x2" }); toast(`${renderColor(current)} 选择 2×2 左上角`); break;
      case SKILLS.SWAP1: setActiveSkill({ key, stage: "pick_from" }); toast(`${renderColor(current)} 选择己子与相邻空点`); break;
      default: break;
    }
  }

  function onCellClick(x,y){
    if(winner!==EMPTY) return;
    if(activeSkill){
      const b = clone2D(board);
      if(activeSkill.key===SKILLS.WALL && activeSkill.stage==="choose_wall"){
        if(b[y][x]!==EMPTY) return;
        setWallCell({x,y, owner: current}); setActiveSkill(null); return;
      }
      if(activeSkill.key===SKILLS.BOMB && activeSkill.stage==="choose_2x2"){
        if(!inBounds(x+1,y+1)) return;
        for(let j=0;j<2;j++) for(let i=0;i<2;i++) b[y+j][x+i]=EMPTY;
        // 若炸到封点则移除
        if(wallCell && x<=wallCell.x && wallCell.x<=x+1 && y<=wallCell.y && wallCell.y<=y+1) setWallCell(null);
        setBoard(b); setActiveSkill(null); return;
      }
      if(activeSkill.key===SKILLS.SWAP1){
        if(activeSkill.stage==="pick_from"){
          if(b[y][x]!==current) return; setActiveSkill({ key: SKILLS.SWAP1, stage: "pick_to", from:{x,y} }); return;
        } else if(activeSkill.stage==="pick_to"){
          const {from}=activeSkill; if(b[y][x]!==EMPTY) return;
          if(Math.max(Math.abs(x-from.x), Math.abs(y-from.y))!==1) return;
          b[y][x]=current; b[from.y][from.x]=EMPTY; setBoard(b); setActiveSkill(null); return;
        }
      }
      return;
    }
    placeStone(x,y);
  }

  // ===== Swap2 (人类交互；AI暂不参加开局) =====
  function handleSwap2Placement(x,y){
    const b = clone2D(board); if(board[y][x]!==EMPTY) return;
    if(swapPhase===SWAP2_PHASE.STEP_A){
      const nB = swapAPlaced.B; const nW = swapAPlaced.W;
      if(nB<2){ b[y][x]=BLACK; setBoard(b); setSwapAPlaced({B:nB+1,W:nW}); return; }
      if(nW<1){ b[y][x]=WHITE; setBoard(b); setSwapAPlaced({B:nB,W:nW+1}); setSwapPhase(SWAP2_PHASE.STEP_B_WAIT_WHITE_SWAP); setCurrent(WHITE); return; }
    }
    if(swapPhase===SWAP2_PHASE.STEP_C){
      const color = current; b[y][x]=color; setBoard(b);
      if(swapCToPlace-1<=0){ setSwapPhase(SWAP2_PHASE.STEP_D_WAIT_FINAL_SWAP); setCurrent(color===BLACK?WHITE:BLACK); }
      else setSwapCToPlace(swapCToPlace-1);
    }
  }
  function chooseSwap(decision){
    if(swapPhase===SWAP2_PHASE.STEP_B_WAIT_WHITE_SWAP){
      // 决定是否交换后，未交换方落 2 子
      const nonSwapper = decision? WHITE : BLACK; // 当前为白在选择
      if(decision) swapColors();
      setCurrent(nonSwapper); setSwapPhase(SWAP2_PHASE.STEP_C); setSwapCToPlace(2); return;
    }
    if(swapPhase===SWAP2_PHASE.STEP_D_WAIT_FINAL_SWAP){
      if(decision) swapColors(); setSwapPhase(SWAP2_PHASE.NORMAL); setCurrent(BLACK); return;
    }
  }
  function swapColors(){
    const b = clone2D(board); for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++){
      if(b[y][x]===BLACK) b[y][x]=WHITE; else if(b[y][x]===WHITE) b[y][x]=BLACK;
    } setBoard(b);
    setSkills(prev=>{ const p=JSON.parse(JSON.stringify(prev)); return { [BLACK]: p[WHITE], [WHITE]: p[BLACK] }; });
  }

  // ===== AI Turn (同步计算，避免状态竞态) =====
  function spendSkillFor(color, key){
    const cfg = skillConfig[key];
    setSkills(prev=>{ const p=JSON.parse(JSON.stringify(prev)); p[color].EP-=cfg.cost; p[color].cd[key]=cfg.cd; p[color].uses[key]+=1; return p; });
  }

  function aiTurnWrapper(){
    if(winner!==EMPTY) return;
    const aiColor = aiLevel!==AI_LEVEL.NONE ? (humanColor===BLACK?WHITE:BLACK) : null;
    if(!aiColor || current!==aiColor) return;
    if(mode===MODES.COMPETITIVE && (swapPhase!==SWAP2_PHASE.NONE && swapPhase!==SWAP2_PHASE.NORMAL)){
      // 暂不支持 AI 参与 Swap2 开局（人类完成开局后 AI 将接管）
      return;
    }

    let b = clone2D(board);
    // 选择技能
    const sPlan = aiChooseSkill({ board: b, color: aiColor, skills });
    let duoActive = false;
    if(sPlan){
      if(sPlan.skill===SKILLS.WALL && sPlan.target){ spendSkillFor(aiColor, SKILLS.WALL); setWallCell({x:sPlan.target.x, y:sPlan.target.y, owner: aiColor}); }
      if(sPlan.skill===SKILLS.DUO){ spendSkillFor(aiColor, SKILLS.DUO); duoActive = true; }
    }

    // 第一步
    let m1 = chooseMoveByDifficulty(b, aiColor, aiLevel); if(!m1) return;
    b[m1.y][m1.x]=aiColor;
    if(isWin(b, m1.x, m1.y, aiColor)){
      setBoard(b); setWinner(aiColor); return;
    }

    // 若双落，第二步
    if(duoActive){
      let m2 = findWinningMove(b, aiColor) || chooseMoveByDifficulty(b, aiColor, aiLevel);
      if(m2){ b[m2.y][m2.x]=aiColor; if(isWin(b, m2.x, m2.y, aiColor)){ setBoard(b); setWinner(aiColor); return; } }
    }

    setBoard(b); // 提交
    endTurn();
  }

  // ===== UI =====
  function renderColor(c){ return c===BLACK?"黑":c===WHITE?"白":""; }
  const turnText = winner? `胜者：${renderColor(winner)}` : (swapPhase!==SWAP2_PHASE.NORMAL && swapPhase!==SWAP2_PHASE.NONE ? "Swap2 开局阶段" : `轮到：${renderColor(current)}`);

  return (
    <div className="min-h-screen w-full bg-neutral-100 text-neutral-900 p-4">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
        {/* Board & header */}
        <div className="bg-white rounded-2xl shadow p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xl font-semibold">技能五子棋</div>
            <div className="text-sm px-3 py-1 rounded-full bg-neutral-100">{turnText}</div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap gap-2 items-center mb-3">
            <select className="border rounded px-3 py-1" value={mode} onChange={e=> setMode(e.target.value)}>
              {Object.values(MODES).map(m=> <option key={m} value={m}>{m}</option>)}
            </select>
            <select className="border rounded px-3 py-1" value={aiLevel} onChange={e=> setAiLevel(e.target.value)}>
              {Object.values(AI_LEVEL).map(m=> <option key={m} value={m}>{m}</option>)}
            </select>
            {aiLevel!==AI_LEVEL.NONE && (
              <select className="border rounded px-3 py-1" value={humanColor} onChange={e=> setHumanColor(parseInt(e.target.value))}>
                <option value={BLACK}>玩家执黑</option>
                <option value={WHITE}>玩家执白</option>
              </select>
            )}
            <button className="px-3 py-1 rounded bg-neutral-900 text-white" onClick={()=> reset()}>重新开始</button>
          </div>

          {/* Swap2 decisions */}
          {mode===MODES.COMPETITIVE && swapPhase!==SWAP2_PHASE.NONE && (
            <Swap2Panel phase={swapPhase} chooseSwap={chooseSwap} />
          )}

          {/* Board */}
          <BoardUI board={board} wallCell={wallCell} onCellClick={onCellClick} winner={winner} />
        </div>

        {/* Sidebar */}
        <div className="bg-white rounded-2xl shadow p-4 flex flex-col gap-3">
          <PlayerPanel color={BLACK} current={current} skills={skills} duoPending={duoPending} />
          <PlayerPanel color={WHITE} current={current} skills={skills} duoPending={duoPending} />
          <div className="border-t pt-3">
            <div className="text-sm font-semibold mb-2">技能面板（当前：{renderColor(current)}）</div>
            <div className="grid grid-cols-2 gap-2">
              <SkillButton label="双落" icon={<IconDuo/>} onClick={()=>activateSkill(SKILLS.DUO)} disabled={disableSkillBtn(skills[current], SKILLS.DUO, swapPhase)} />
              <SkillButton label="封点" icon={<IconWall/>} onClick={()=>activateSkill(SKILLS.WALL)} disabled={disableSkillBtn(skills[current], SKILLS.WALL, swapPhase)} />
              <SkillButton label="清除2×2" icon={<IconBomb/>} onClick={()=>activateSkill(SKILLS.BOMB)} disabled={disableSkillBtn(skills[current], SKILLS.BOMB, swapPhase)} />
              <SkillButton label="换位" icon={<IconSwap/>} onClick={()=>activateSkill(SKILLS.SWAP1)} disabled={disableSkillBtn(skills[current], SKILLS.SWAP1, swapPhase)} />
            </div>
            <div className="text-xs text-neutral-500 mt-2">提示：Swap2 开局阶段不允许释放技能；封点仅封对手 1 回合。</div>
          </div>
        </div>
      </div>

      {/* Toasts */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col gap-2">
        {toasts.map(t=> (
          <div key={t.id} className="px-3 py-2 rounded-lg shadow bg-neutral-900 text-white text-sm">{t.msg}</div>
        ))}
      </div>
    </div>
  );
}

function disableSkillBtn(s, key, swapPhase){
  if(swapPhase!==SWAP2_PHASE.NONE && swapPhase!==SWAP2_PHASE.NORMAL) return true;
  const cfg = skillConfig[key];
  return s.EP<cfg.cost || s.cd[key]>0 || s.uses[key]>=cfg.maxUse;
}

function BoardUI({ board, wallCell, onCellClick, winner }){
  return (
    <div className="relative select-none">
      <div className="grid" style={{ gridTemplateColumns: `repeat(${SIZE}, 28px)`, gridTemplateRows: `repeat(${SIZE}, 28px)` }}>
        {board.map((row,y)=> row.map((cell,x)=> (
          <div key={`${x}-${y}`} className="w-7 h-7 border border-amber-300 bg-amber-100 relative flex items-center justify-center cursor-pointer hover:bg-amber-200" onClick={()=> onCellClick(x,y)}>
            {cell!==EMPTY && (<div className={`w-5 h-5 rounded-full ${cell===BLACK?"bg-black":"bg-white border"}`}></div>)}
            {wallCell && wallCell.x===x && wallCell.y===y && (<div className="absolute inset-0 bg-neutral-800/30 flex items-center justify-center text-[10px] text-white">封</div>)}
          </div>
        )))}
      </div>
      {winner!==EMPTY && (<div className="absolute inset-0 bg-white/70 flex items-center justify-center text-2xl font-bold">{winner===BLACK?"黑胜":"白胜"}</div>)}
    </div>
  );
}

function PlayerPanel({ color, current, skills, duoPending }){
  const s = skills[color]; const isTurn = current===color;
  return (
    <div className={`rounded-xl p-3 ${isTurn?"bg-neutral-50 border": "bg-white border"}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`w-4 h-4 rounded-full ${color===BLACK?"bg-black":"bg-white border"}`}></div>
          <div className="font-semibold text-sm">{color===BLACK?"黑方":"白方"}{isTurn?"（行动中）":""}</div>
        </div>
        <div className="text-xs">EP：<b>{s.EP}</b> / 3</div>
      </div>
      <div className="grid grid-cols-4 gap-2 mt-2 text-[11px]">
        {Object.keys(SKILLS).map(k=> (
          <div key={k} className="p-2 rounded border">
            <div className="flex items-center gap-1 mb-1">
              {k===SKILLS.DUO && <IconDuo/>}
              {k===SKILLS.WALL && <IconWall/>}
              {k===SKILLS.BOMB && <IconBomb/>}
              {k===SKILLS.SWAP1 && <IconSwap/>}
              <span>{skillConfig[k].label}</span>
            </div>
            <div>CD: {s.cd[k]}</div>
            <div>用: {s.uses[k]}/{skillConfig[k].maxUse}</div>
          </div>
        ))}
      </div>
      {isTurn && duoPending>0 && (<div className="mt-2 text-xs text-rose-600">双落进行中：还需落 {duoPending} 子</div>)}
    </div>
  );
}

function SkillButton({ label, icon, onClick, disabled }){
  return (
    <button onClick={onClick} disabled={disabled} className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${disabled?"opacity-40 cursor-not-allowed":"hover:shadow"}`}>
      {icon}
      <span className="text-sm">{label}</span>
    </button>
  );
}

function Swap2Panel({ phase, chooseSwap }){
  return (
    <div className="mb-3 p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-sm">
      <div className="font-semibold mb-2">Swap2 开局流程</div>
      {phase===1 && <div>步骤A：黑方依次在棋盘上放置 <b>2 黑 1 白</b>（前三手）。第三手落完后进入下一步。</div>}
      {phase===2 && (
        <div className="flex items-center gap-2">
          <div>步骤B：白方选择是否交换棋色？</div>
          <button className="px-2 py-1 rounded bg-neutral-900 text-white" onClick={()=>chooseSwap(true)}>交换</button>
          <button className="px-2 py-1 rounded border" onClick={()=>chooseSwap(false)}>不交换</button>
        </div>
      )}
      {phase===3 && <div>步骤C：未交换的一方在棋盘上再落 <b>2 子</b>，然后进入步骤D。</div>}
      {phase===4 && (
        <div className="flex items-center gap-2">
          <div>步骤D：另一方可选择是否进行<strong>第二次交换</strong>。</div>
          <button className="px-2 py-1 rounded bg-neutral-900 text-white" onClick={()=>chooseSwap(true)}>交换</button>
          <button className="px-2 py-1 rounded border" onClick={()=>chooseSwap(false)}>不交换</button>
        </div>
      )}
      {phase===5 && <div>进入常规对局。</div>}
    </div>
  );
}
