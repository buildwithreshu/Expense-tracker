// ── State ──
let transactions = JSON.parse(localStorage.getItem('spendly_txns')||'[]');
let budget = parseFloat(localStorage.getItem('spendly_budget')||'0');
let currentType = 'expense';
let txnFilter = 'all';
let currentView = 'dashboard';
let viewMonth = new Date();
let lineChart = null, donutChart = null;

const CAT_EMOJI = {food:'🍔',transport:'🚌',shopping:'🛍️',health:'💊',entertainment:'🎬',utilities:'💡',salary:'💼',other:'📦'};
const CAT_COLORS = {food:'#fbbf24',transport:'#60a5fa',shopping:'#f472b6',health:'#4ade80',entertainment:'#a78bfa',utilities:'#fb923c',salary:'#34d399',other:'#71717a'};
const fmt = n => '₹'+Math.abs(n).toLocaleString('en-IN',{minimumFractionDigits:0,maximumFractionDigits:0});

// ── Month helpers ──
function getMonthLabel(d){ return d.toLocaleDateString('en',{month:'long',year:'numeric'}) }
function getMonthTxns(){
  const m=viewMonth.getMonth(), y=viewMonth.getFullYear();
  return transactions.filter(t=>{ const d=new Date(t.date); return d.getMonth()===m && d.getFullYear()===y; });
}
function changeMonth(dir){ viewMonth.setMonth(viewMonth.getMonth()+dir); render(); }

// ── Views ──
function setView(v){
  currentView=v;
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  event.currentTarget.classList.add('active');
  document.getElementById('page-title').textContent = v==='dashboard'?'Dashboard':v==='transactions'?'Transactions':'Analytics';
  document.getElementById('page-sub').textContent = v==='dashboard'?'Your financial overview':v==='transactions'?'All your transactions':'Spending insights';
  document.getElementById('stats-row').style.display = v==='transactions'?'none':'grid';
  document.getElementById('charts-row').style.display = v==='transactions'?'none':'grid';
  render();
}
function setFilter(f,el){ txnFilter=f; document.querySelectorAll('.filter-btn').forEach(b=>b.classList.remove('active')); el.classList.add('active'); renderTxns(); }

// ── Budget ──
function saveBudget(){
  budget = parseFloat(document.getElementById('budget-input').value)||0;
  localStorage.setItem('spendly_budget',budget);
  document.getElementById('budget-input').value='';
  renderBudget();
}
function renderBudget(){
  const mtxns = getMonthTxns();
  const spent = mtxns.filter(t=>t.type==='expense').reduce((a,t)=>a+t.amount,0);
  document.getElementById('sb-budget').textContent = budget ? fmt(budget) : '₹0';
  if(budget){
    const pct = Math.min((spent/budget)*100,100);
    const fill = document.getElementById('sb-fill');
    fill.style.width = pct+'%';
    fill.className = 'budget-fill' + (pct>90?' over':pct>70?' warn':'');
    document.getElementById('sb-meta').textContent = fmt(spent)+' spent · '+fmt(Math.max(budget-spent,0))+' left';
  } else {
    document.getElementById('sb-meta').textContent = 'Set a budget to track spending';
    document.getElementById('sb-fill').style.width='0%';
  }
}

// ── Stats ──
function renderStats(){
  const mtxns = getMonthTxns();
  const income = mtxns.filter(t=>t.type==='income').reduce((a,t)=>a+t.amount,0);
  const expense = mtxns.filter(t=>t.type==='expense').reduce((a,t)=>a+t.amount,0);
  const balance = income - expense;
  document.getElementById('stat-balance').textContent = fmt(balance);
  document.getElementById('stat-income').textContent = fmt(income);
  document.getElementById('stat-expense').textContent = fmt(expense);
  document.getElementById('stat-count').textContent = mtxns.length;
  document.getElementById('stat-balance-d').textContent = balance>=0?'Healthy balance':'Overspent';
  document.getElementById('stat-balance-d').className = 'sdelta '+(balance>=0?'up':'down');
  document.getElementById('stat-income-d').textContent = income>0?mtxns.filter(t=>t.type==='income').length+' income entries':'No income yet';
  document.getElementById('stat-expense-d').textContent = expense>0?mtxns.filter(t=>t.type==='expense').length+' transactions':'No expenses yet';
  document.getElementById('stat-count-d').textContent = getMonthLabel(viewMonth);
}

// ── Line Chart ──
function renderLineChart(){
  const mtxns = getMonthTxns();
  const m=viewMonth.getMonth(), y=viewMonth.getFullYear();
  const days = new Date(y,m+1,0).getDate();
  const labels=[], incData=[], expData=[];
  for(let d=1;d<=days;d++){
    labels.push(d);
    const dayTxns = mtxns.filter(t=>new Date(t.date).getDate()===d);
    incData.push(dayTxns.filter(t=>t.type==='income').reduce((a,t)=>a+t.amount,0));
    expData.push(dayTxns.filter(t=>t.type==='expense').reduce((a,t)=>a+t.amount,0));
  }
  document.getElementById('chart-period').textContent = getMonthLabel(viewMonth);
  if(lineChart) lineChart.destroy();
  lineChart = new Chart(document.getElementById('line-chart'),{
    type:'line',
    data:{labels,datasets:[
      {label:'Income',data:incData,borderColor:'#4ade80',backgroundColor:'rgba(74,222,128,0.08)',tension:.4,pointRadius:2,fill:true},
      {label:'Expense',data:expData,borderColor:'#f87171',backgroundColor:'rgba(248,113,113,0.08)',tension:.4,pointRadius:2,fill:true}
    ]},
    options:{
      responsive:true,maintainAspectRatio:false,
      plugins:{legend:{labels:{color:'#71717a',font:{family:'DM Sans',size:12},boxWidth:12,boxHeight:12,borderRadius:4}},tooltip:{callbacks:{label:ctx=>ctx.dataset.label+': ₹'+ctx.parsed.y.toLocaleString('en-IN')}}},
      scales:{
        x:{grid:{color:'rgba(255,255,255,0.04)'},ticks:{color:'#52525b',font:{family:'DM Sans',size:11},maxTicksLimit:8}},
        y:{grid:{color:'rgba(255,255,255,0.04)'},ticks:{color:'#52525b',font:{family:'DM Sans',size:11},callback:v=>'₹'+v.toLocaleString('en-IN')}}
      }
    }
  });
}

// ── Donut ──
function renderDonut(){
  const mtxns = getMonthTxns().filter(t=>t.type==='expense');
  const cats={};
  mtxns.forEach(t=>{ cats[t.category]=(cats[t.category]||0)+t.amount; });
  const entries = Object.entries(cats).sort((a,b)=>b[1]-a[1]);
  const total = entries.reduce((a,[,v])=>a+v,0);
  if(donutChart) donutChart.destroy();
  if(!entries.length){
    document.getElementById('cat-legend').innerHTML='<div style="color:var(--muted);font-size:13px;text-align:center;padding:8px">No expenses this month</div>';
    return;
  }
  donutChart = new Chart(document.getElementById('donut-chart'),{
    type:'doughnut',
    data:{
      labels:entries.map(([k])=>k),
      datasets:[{data:entries.map(([,v])=>v),backgroundColor:entries.map(([k])=>CAT_COLORS[k]||'#71717a'),borderWidth:0,hoverOffset:6}]
    },
    options:{responsive:true,maintainAspectRatio:false,cutout:'72%',plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>CAT_EMOJI[ctx.label]||'📦' +' '+ctx.label+': ₹'+ctx.parsed.toLocaleString('en-IN')}}}}
  });
  document.getElementById('cat-legend').innerHTML = entries.slice(0,5).map(([k,v])=>`
    <div class="legend-item">
      <div class="legend-left"><div class="legend-dot" style="background:${CAT_COLORS[k]||'#71717a'}"></div>${CAT_EMOJI[k]||'📦'} ${k}</div>
      <div style="display:flex;gap:12px;align-items:center"><span class="legend-pct">${total?Math.round(v/total*100):0}%</span><span style="font-size:13px;font-weight:500">${fmt(v)}</span></div>
    </div>`).join('');
}

// ── Transactions ──
function renderTxns(){
  const mtxns = getMonthTxns()
    .filter(t=>txnFilter==='all'||t.type===txnFilter)
    .sort((a,b)=>new Date(b.date)-new Date(a.date));
  const limit = currentView==='dashboard' ? 8 : 999;
  const shown = mtxns.slice(0,limit);
  document.getElementById('txn-title').textContent = currentView==='dashboard'?'Recent Transactions':'All Transactions';
  if(!shown.length){
    document.getElementById('txn-list').innerHTML='<div class="empty">No transactions found for this period.<br><span style="opacity:.5">Click "+ Add" to get started.</span></div>';
    return;
  }
  document.getElementById('txn-list').innerHTML = shown.map(t=>`
    <div class="txn-row">
      <div class="txn-icon cat-${t.category}">${CAT_EMOJI[t.category]||'📦'}</div>
      <div class="txn-info">
        <div class="txn-name">${t.desc}</div>
        <div class="txn-cat">${t.category.charAt(0).toUpperCase()+t.category.slice(1)}</div>
      </div>
      <div class="txn-date">${new Date(t.date).toLocaleDateString('en',{month:'short',day:'numeric'})}</div>
      <div class="txn-amt ${t.type==='expense'?'neg':'pos'}">${t.type==='expense'?'-':'+'}${fmt(t.amount)}</div>
      <button class="txn-del" onclick="deleteTxn('${t.id}')" title="Delete">✕</button>
    </div>`).join('');
}

// ── CRUD ──
function addTransaction(){
  const desc = document.getElementById('f-desc').value.trim();
  const amount = parseFloat(document.getElementById('f-amount').value);
  const category = document.getElementById('f-cat').value;
  const date = document.getElementById('f-date').value;
  if(!desc||!amount||!date){ alert('Please fill all fields.'); return; }
  transactions.push({id:Date.now().toString(),type:currentType,desc,amount,category,date});
  localStorage.setItem('spendly_txns',JSON.stringify(transactions));
  closeModal(); render();
}
function deleteTxn(id){
  transactions = transactions.filter(t=>t.id!==id);
  localStorage.setItem('spendly_txns',JSON.stringify(transactions));
  render();
}

// ── Modal ──
function openModal(){
  document.getElementById('overlay').classList.add('open');
  document.getElementById('f-date').value = new Date().toISOString().slice(0,10);
  document.getElementById('f-desc').focus();
}
function closeModal(){ document.getElementById('overlay').classList.remove('open'); resetForm(); }
function handleOverlayClick(e){ if(e.target===document.getElementById('overlay')) closeModal(); }
function resetForm(){
  ['f-desc','f-amount'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('f-cat').value='food';
  setType('expense');
}
function setType(t){
  currentType=t;
  document.getElementById('type-expense').classList.toggle('active',t==='expense');
  document.getElementById('type-income').classList.toggle('active',t==='income');
  if(t==='income') document.getElementById('f-cat').value='salary';
  else document.getElementById('f-cat').value='food';
}

// ── Main render ──
function render(){
  document.getElementById('month-label').textContent = getMonthLabel(viewMonth);
  renderStats(); renderBudget(); renderTxns();
  if(currentView!=='transactions'){ renderLineChart(); renderDonut(); }
}

// ── Seed demo data ──
function seedDemo(){
  const y=2026, m=4;
  const demo=[
    {id:'d1',type:'income',desc:'Monthly Salary',amount:65000,category:'salary',date:`${y}-${m+1}-01`},
    {id:'d2',type:'expense',desc:'Grocery Shopping',amount:3200,category:'food',date:`${y}-${m+1}-03`},
    {id:'d3',type:'expense',desc:'Metro Card Recharge',amount:500,category:'transport',date:`${y}-${m+1}-05`},
    {id:'d4',type:'expense',desc:'Netflix Subscription',amount:649,category:'entertainment',date:`${y}-${m+1}-07`},
    {id:'d5',type:'expense',desc:'Pharmacy',amount:850,category:'health',date:`${y}-${m+1}-09`},
    {id:'d6',type:'expense',desc:'Zomato Order',amount:480,category:'food',date:`${y}-${m+1}-11`},
    {id:'d7',type:'expense',desc:'Electricity Bill',amount:1800,category:'utilities',date:`${y}-${m+1}-13`},
    {id:'d8',type:'expense',desc:'Amazon Purchase',amount:2400,category:'shopping',date:`${y}-${m+1}-15`},
    {id:'d9',type:'income',desc:'Freelance Project',amount:12000,category:'salary',date:`${y}-${m+1}-17`},
    {id:'d10',type:'expense',desc:'Weekend Outing',amount:1200,category:'entertainment',date:`${y}-${m+1}-19`},
    {id:'d11',type:'expense',desc:'Cab Rides',amount:640,category:'transport',date:`${y}-${m+1}-21`},
    {id:'d12',type:'expense',desc:'Restaurant Dinner',amount:1800,category:'food',date:`${y}-${m+1}-23`},
  ];
  transactions = demo;
  budget = 30000;
  localStorage.setItem('spendly_txns',JSON.stringify(transactions));
  localStorage.setItem('spendly_budget',budget);
}
if(!transactions.length){ seedDemo(); }

document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeModal(); });
render();