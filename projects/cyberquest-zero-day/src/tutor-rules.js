// Browser fallback uses the same authored lesson catalog as the Python tutor.
export function deriveState(mission,input={},progress={}){
 const s={...input};if(mission==='time'){
  let v={integrity:60,isolated:false,backup:'none',restored:false},history=[];
  for(const action of s.actions??[]){if(action==='rewind'){if(history.length)v=history.pop();continue;}history.push({...v});if(action==='isolate')v.isolated=!v.isolated;else if(['verified','corrupt'].includes(action))v.backup=action;else if(action==='risky'){v.integrity=Math.max(0,v.integrity-40);v.restored=false;}else if(action==='restore'){const good=v.isolated&&v.backup==='verified';v.integrity=good?100:20;v.restored=good;}}Object.assign(s,v);
 }
 if(mission==='arena')s.wrongWave=(s.answers??[]).findIndex((v,i)=>v!==['mfa','isolate','patch','segment'][i]);
 if(mission==='dna'){const values=Object.entries(progress.skills??{}).filter(([,v])=>typeof v==='number');s.measuredCount=values.length;s.weakChoice=values.some(([k,v])=>k===s.skill&&v===Math.min(...values.map(([,n])=>n)));}return s;
}
export function matches(rule,state){const a=state[rule.field],b=rule.value;switch(rule.op){case'eq':return a===b;case'ne':return a!==b;case'contains':return Array.isArray(a)&&a.includes(b);case'notcontains':return !Array.isArray(a)||!a.includes(b);case'len_lt':return !Array.isArray(a)||a.length<b;case'lt':return typeof a==='number'&&a<b;case'gte':return typeof a==='number'&&a>=b;default:return false;}}
export function localGuidance(catalog,event,hints=0,topics=[]){
 const base={source:'browser-rules',expression:'curious',mission:event.mission,hintLevel:Math.min(hints,2),step:0,totalSteps:0,issue:null,scanning:false};let intent=event.event;
 if(intent==='question'){const q=event.question?.toLowerCase()??'',topic=topics.find(t=>new RegExp(t.pattern).test(q));if(topic&&/what|how|teach|explain|деген|қалай/.test(q))return{...base,title:topic.title,text:topic.text,scanning:true};if(/progress|score|xp|level|прогресс|нәтиже/.test(q))intent='progress';else if(/why|mistake|wrong|неге|қате/.test(q))intent='explain';else if(/practice|real life|teach|lesson|үйрет/.test(q))intent='lesson';else if(!/help|hint|next|mfa|password|phish|backup|hash|network|session|evidence|көмек/.test(q))return{...base,title:'Cybersecurity tutor',text:'I am a local, rule-based tutor for these seven operations. Ask about the current mission, a mistake, practical skills or your saved progress. I do not browse the web or invent answers.'};}
 if(intent==='greeting')return{...base,expression:'happy',title:'Secure channel online',text:"Welcome back, Agent Nova! I'm CY-BOT, your little cyber companion. Press F whenever you need me. We will investigate, test and learn together. Your city is ready to explore."};
 if(intent==='progress')return{...base,title:'Your saved progress',text:`You have saved results for ${Object.keys(event.progress?.missions??{}).length} of seven operations and earned ${event.progress?.xp??0} XP. Your best results stay saved. Cyber DNA compares measured skills; an unmeasured skill is not a failure.`};
 const lesson=catalog[event.mission];if(!lesson)return{...base,title:'Explore together',text:'Explore the seven neon districts. Follow your map marker, approach a glowing door and press E. Inside, find the operation terminal. Press F for a hint about what you are actually doing.'};
 const s=deriveState(event.mission,event.state,event.progress),issue=lesson.rules.find(r=>matches(r,s)),step=issue?.step??lesson.steps.length-1;Object.assign(base,{step:step+1,totalSteps:lesson.steps.length,issue:issue?.field??null});let text;
 if(intent==='lesson')text=lesson.practice;
 else if(intent==='submission'&&event.score===100){base.expression='happy';text=`Good work! Your saved result is ${event.score} out of 100. Explain why your controls address the risk. ${lesson.practice}`;}
 else if(['mission_open','enter'].includes(intent)){base.scanning=true;text=`${lesson.objective} Step ${step+1}: ${lesson.steps[step]}`;}
 else if(issue){base.expression=['action','submission','explain'].includes(intent)?'concerned':'curious';base.scanning=true;const prefix=intent==='submission'&&event.score!==undefined?`Your submitted result is ${event.score} out of 100. `:'';text=prefix+(hints===0&&!['action','explain','submission'].includes(intent)?issue.question:issue.reason+' '+issue.question);if(hints>=2||intent==='explain')text+=' '+issue.next;}
 else{base.expression='happy';text=`Your current checks look consistent. ${lesson.steps.at(-1)} Submit the operation report when you can explain your reasoning.`;}
 return{...base,title:lesson.name,text};
}
