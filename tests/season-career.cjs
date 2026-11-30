const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({});
for(const file of ['game-data','storage','game','career-story','tickets']) vm.runInContext(fs.readFileSync(__dirname+'/../js/'+file+'.js','utf8'),ctx);
const F=ctx.FP;
function start(position,seed){
 const stats=F.careerAbilityCandidates(seed,position)[0].stats;
 return F.restoreCareer({id:'season-'+seed,rules:9,seed,name:'테스트',position,hand:position==='투수'?'우투':'우타',candidateIndex:0,startingAbilities:stats,moves:[]});
}
const move=(c,value)=>F.restoreCareer({...c,moves:[...c.moves,value]});
const winners=new Set(),outcomes=new Set(),offers=new Map(),growth=new Map();
for(const position of ['투수','타자']) {
 offers.set(position,new Set());growth.set(position,new Set());
 for(let seed=0;seed<100;seed++){
  let c=start(position,seed);
  assert(c&&c.phase==='season');
  assert.equal(move(c,0),null);
  for(let i=0;i<25&&!c.retired;i++){
   const prev=c;
   if(c.phase==='season'){
    c=move(c,-1);
    assert(c&&c.step===prev.step+1);
    assert(c.log.at(-1).team.rank>=1&&c.log.at(-1).team.rank<=10);
    assert(c.log.at(-1).team.rank<=5||!c.log.at(-1).team.rounds.length);
    outcomes.add(c.log.at(-1).team.result);
    if(c.log.at(-1).team.result==='우승')winners.add(c.log.at(-1).club);
   }else if(c.phase==='choice'){
    assert.equal(c.pending.choices.length,3);
    assert.equal(move(c,-1),null);
    assert.equal(move(c,3),null);
    c.pending.choices.forEach(choice=>offers.get(position).add(choice.id));
    const option=(seed+c.step)%3;
    const before=F.seasonChoiceEffects(c.pending.choices[option],c.choiceBaseline,c.position).join(' · ');
    c=move(c,option);
    assert.equal(c.story.at(-1).result,before);
    c.abilities.forEach((stat,index)=>{if(stat>prev.abilities[index])growth.get(position).add(index);});
   }else{
    assert.equal(move(c,-1),null);
    c=move(c,-2);
    assert.equal(c.step,prev.step);
   }
   assert.equal(JSON.stringify(F.restoreCareer(c)),JSON.stringify(c));
  }
  assert(c.retired&&[7,8].includes(c.step));
  assert.equal(c.champion,c.log.some(entry=>entry.team.result==='우승'));
 }
}
assert(winners.size>=3&&outcomes.has('준우승')&&outcomes.has('정규시즌 탈락'));
assert([...offers.values()].every(items=>items.size>=12));
assert([...growth.values()].every(items=>items.size===6));
const custom=F.restoreCareer({id:'custom',rules:9,seed:10,position:'타자',hand:'좌타',startingAbilities:[50,50,50,50,50,50],moves:[-1]});
assert(custom&&custom.phase==='choice');
assert.equal(F.restoreCareer({...custom,startingAbilities:[50,50,50,49,50,50]}),null);
console.log('PASS 200 new careers, all six abilities, varied offers, deterministic playoffs and explicit next season');

const retirementMove=F.earlyRetirementMove;
const first=start('타자',500);
const firstChoice=move(first,-1);
const firstReview=move(firstChoice,0);
for(const current of [first,firstChoice,firstReview,move(firstReview,-2)]){
 const retired=move(current,retirementMove);
 assert(retired.retired&&retired.phase==='retired'&&retired.pending===null&&retired.choiceBaseline===null);
 assert.equal(JSON.stringify(retired.log),JSON.stringify(current.log));
 assert.equal(JSON.stringify(retired.abilities),JSON.stringify(current.abilities));
 assert.equal(JSON.stringify(F.storyRewardIds(retired)),JSON.stringify(F.storyRewardIds(current)));
 assert.equal(JSON.stringify(F.restoreCareer(retired)),JSON.stringify(retired));
 assert.equal(move(retired,-1),null);
 assert.equal(move(retired,retirementMove),null);
}
assert.equal(F.careerTitleOptions(move(first,retirementMove)).length,0);
console.log('PASS immediate retirement in every active phase, deterministic replay and no unearned rewards');
