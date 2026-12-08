const canvas = document.getElementById('stimulus');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const classes = ['Circle','Triangle','Square'];
const conditions = {original:'Unmodified image',rotate:'Rotated 25°',dim:'Low brightness',noise:'Visual noise',blur:'Soft blur'};
let round = 0, selected = null, model = null, modelUrl = '', current = null;
let records = [];
let challengeSeed = 0;

function seeded(seed){let x=Math.sin(seed*9301+49297)*233280;return x-Math.floor(x)}
function makeChallenge(){
  challengeSeed++;
  const label=classes[Math.floor(seeded(challengeSeed)*3)];
  const bg=['#0b1729','#101a31','#11172b'][Math.floor(seeded(challengeSeed+5)*3)];
  return {label,bg,seed:challengeSeed};
}
function drawStimulus(){
  if(!current) current=makeChallenge();
  const w=canvas.width,h=canvas.height;
  ctx.save();ctx.clearRect(0,0,w,h);ctx.fillStyle=current.bg;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#253653';ctx.lineWidth=1;
  for(let x=0;x<w;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
  for(let y=0;y<h;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
  ctx.translate(w/2,h/2);
  const cond=$('condition').value;
  if(cond==='rotate')ctx.rotate(Math.PI*25/180);
  if(cond==='dim')ctx.globalAlpha=.42;
  if(cond==='blur')ctx.filter='blur(3px)';
  const color=['#70e1dc','#a99bff','#f2c879'][Math.floor(seeded(current.seed+9)*3)];
  ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=9;
  const s=112;
  if(current.label==='Circle'){ctx.beginPath();ctx.arc(0,0,s,0,Math.PI*2);ctx.fill()}
  if(current.label==='Square'){ctx.fillRect(-s,-s,s*2,s*2)}
  if(current.label==='Triangle'){ctx.beginPath();ctx.moveTo(0,-s-18);ctx.lineTo(s+15,s);ctx.lineTo(-s-15,s);ctx.closePath();ctx.fill()}
  // Secondary shapes create a small visual-recognition task, while target remains the largest central shape.
  ctx.globalAlpha*=.18;ctx.fillStyle='#eaf2ff';
  for(let i=0;i<7;i++){let x=(seeded(current.seed+i+20)-.5)*w*.8,y=(seeded(current.seed+i+40)-.5)*h*.7;ctx.beginPath();ctx.arc(x,y,5+seeded(i+current.seed)*9,0,Math.PI*2);ctx.fill()}
  ctx.restore();
  if(cond==='noise'){
    ctx.save();for(let i=0;i<1700;i++){ctx.fillStyle=`rgba(230,240,255,${seeded(i+current.seed)*.23})`;ctx.fillRect(seeded(i+4)*w,seeded(i+88)*h,2,2)}ctx.restore();
  }
  $('conditionTag').textContent=cond.toUpperCase();
  $('conditionName').textContent=conditions[cond];
  $('stimulusName').textContent='Geometric target · '+current.label+' (hidden)';
}
function setSelection(answer){
  selected=answer;
  document.querySelectorAll('.answer').forEach(b=>b.classList.toggle('selected',b.dataset.answer===answer));
  $('submitAnswer').disabled=!selected;
}
document.querySelectorAll('.answer').forEach(b=>b.addEventListener('click',()=>setSelection(b.dataset.answer)));
$('condition').addEventListener('change',()=>{drawStimulus();resetRoundView()});
$('newChallenge').addEventListener('click',()=>{current=makeChallenge();drawStimulus();resetRoundView()});
function resetRoundView(){selected=null;setSelection(null);$('predictionResult').classList.add('hidden');$('comparison').classList.add('hidden');$('modelPlaceholder').classList.remove('hidden');$('engineStatus').textContent='Awaiting prediction';}
$('openSettings').addEventListener('click',()=>{$('settings').classList.remove('hidden');$('modelPlaceholder').classList.add('hidden')});
$('closeSettings').addEventListener('click',()=>{$('settings').classList.add('hidden');$('modelPlaceholder').classList.remove('hidden')});
$('loadModel').addEventListener('click',async()=>{
  const url=$('modelUrl').value.trim();
  if(!url){alert('Paste your Teachable Machine model URL first.');return}
  const normalized=url.endsWith('/')?url:url+'/';
  $('engineStatus').textContent='Loading model…';
  try{
    model=await tmImage.load(normalized+'model.json',normalized+'metadata.json');
    modelUrl=normalized;$('modelState').textContent='LIVE MODEL';$('modelState').classList.remove('muted');
    $('settings').classList.add('hidden');$('modelPlaceholder').classList.remove('hidden');
    $('modelPlaceholder').querySelector('h3').textContent='Model connected';
    $('modelPlaceholder').querySelector('p').textContent='Your Teachable Machine image model is ready. Predictions will run locally in this browser.';
    $('openSettings').textContent='Change model →';$('engineStatus').textContent='Teachable Machine loaded';
  }catch(e){$('engineStatus').textContent='Could not load model';alert('Could not load that model. Check that the URL is the Teachable Machine share URL and that the project is an image model.')}
});
async function classify(){
  if(model){
    // Use the challenge canvas as the model input. Model labels must match the target classes.
    const preds=await model.predict(canvas);
    return preds.map(p=>({class:p.className,probability:p.probability})).sort((a,b)=>b.probability-a.probability);
  }
  // Explicitly simulated predictions for interface demonstration; not machine-learning results.
  const cond=$('condition').value;
  const trueLabel=current.label;
  let chosen=trueLabel;
  const errorChance={original:.08,rotate:.32,dim:.20,noise:.42,blur:.27}[cond];
  if(seeded(current.seed+round*17+101)<errorChance)chosen=classes[(classes.indexOf(trueLabel)+1+Math.floor(seeded(round+77)*2))%3];
  const confidence=chosen===trueLabel?.68+seeded(round+2)*.27:.51+seeded(round+8)*.28;
  return classes.map(c=>({class:c,probability:c===chosen?confidence:(1-confidence)/2})).sort((a,b)=>b.probability-a.probability);
}
$('submitAnswer').addEventListener('click',async()=>{
  if(!selected||!current)return;
  $('submitAnswer').disabled=true;$('engineStatus').textContent='Analyzing image…';
  let preds;
  try{preds=await classify()}catch(e){$('engineStatus').textContent='Prediction failed';$('submitAnswer').disabled=false;return}
  const top=preds[0], ai=top.class, confidence=top.probability;
  const rec={round:round+1,target:current.label,human:selected,ai,confidence,condition:$('condition').value,humanCorrect:selected===current.label,aiCorrect:ai===current.label,agreement:selected===ai,mode:model?'Teachable Machine':'Simulated demo'};
  records.push(rec);round++;
  $('roundLabel').textContent=`ROUND ${String(round+1).padStart(2,'0')} / 08`;
  $('modelPlaceholder').classList.add('hidden');$('predictionResult').classList.remove('hidden');$('comparison').classList.remove('hidden');
  $('aiPrediction').textContent=ai;$('aiConfidence').textContent=Math.round(confidence*100)+'%';$('confidenceBar').style.width=(confidence*100)+'%';
  $('probabilities').innerHTML=preds.map(p=>`<div class="prob-line"><span>${escapeHtml(p.class)}</span><i><b style="width:${Math.round(p.probability*100)}%"></b></i><span>${Math.round(p.probability*100)}%</span></div>`).join('');
  $('humanResult').textContent=selected+' · '+(rec.humanCorrect?'Correct':'Incorrect');
  $('machineResult').textContent=ai+' · '+(rec.aiCorrect?'Correct':'Incorrect');
  $('insight').textContent=rec.agreement?'Human and AI agreed on this prediction.':`Disagreement detected: you chose ${selected}, while the model chose ${ai}. The target was ${current.label}.`;
  $('engineStatus').textContent=model?'Prediction complete · local model':'Demo prediction · simulated, not real AI';
  updateDashboard();
  setSelection(null);
  $('submitAnswer').disabled=true;
});
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function updateDashboard(){
  const n=records.length, avg=k=>Math.round(records.filter(r=>r[k]).length/n*100)+'%';
  $('roundsMetric').textContent=n;$('humanMetric').textContent=avg('humanCorrect');$('aiMetric').textContent=avg('aiCorrect');$('agreementMetric').textContent=avg('agreement');
  const chart=$('conditionChart');const conds=['original','rotate','dim','noise','blur'];
  chart.innerHTML=conds.map(c=>{const rs=records.filter(r=>r.condition===c);const val=rs.length?Math.round(rs.filter(r=>r.aiCorrect).length/rs.length*100):0;return `<div class="bar-item"><span>${conditions[c].replace(' image','')}</span><div class="bar-track"><i style="width:${val}%"></i></div><b>${rs.length?val+'%':'—'}</b></div>`}).join('');
  $('observationLog').innerHTML=records.slice().reverse().slice(0,5).map(r=>`<div class="log-entry"><b>Round ${r.round}:</b> ${r.agreement?'Human and AI agreed':'Prediction disagreement'} · ${escapeHtml(conditions[r.condition])}<small>Target: ${r.target} · Human: ${r.human} · AI: ${r.ai} · ${r.mode}</small></div>`).join('');
}
$('exportCsv').addEventListener('click',()=>{
  if(!records.length){alert('Complete at least one round before exporting.');return}
  const cols=['round','target','human','ai','confidence','condition','humanCorrect','aiCorrect','agreement','mode'];
  const csv=[cols.join(','),...records.map(r=>cols.map(k=>JSON.stringify(r[k])).join(','))].join('\n');
  const blob=new Blob([csv],{type:'text/csv'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='patternmind-session.csv';a.click();URL.revokeObjectURL(url);
});
drawStimulus();
