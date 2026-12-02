const KEY='beepocketbudget_transactions_v2';
const $=s=>document.querySelector(s), money=n=>Number(n||0).toLocaleString('th-TH',{maximumFractionDigits:2});
const pad=n=>String(n).padStart(2,'0'), today=()=>{let d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const TH_MONTHS=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const thaiDate=(iso,opts={})=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(String(iso||'')))return '';let [y,m,d]=iso.split('-').map(Number);return opts.short?`${d} ${TH_MONTHS[m-1].slice(0,3)} ${y+543}`:`${d} ${TH_MONTHS[m-1]} ${y+543}`};
const thaiMonth=(y,m)=>`${TH_MONTHS[m-1]} ${y+543}`;
const monthKey=d=>String(d||'').slice(0,7), sum=(a,t)=>a.filter(x=>!t||x.type===t).reduce((s,x)=>s+Number(x.amount||0),0);
const monthName=m=>{let [y,mm]=m.split('-').map(Number);return new Date(y,mm-1,1).toLocaleDateString('th-TH',{month:'long',year:'numeric'})};
let items=[],screen='home',sidebarActive=0,type='income',filter='all',period='month',year=String(new Date().getFullYear()),month=pad(new Date().getMonth()+1),editing=null;
let historyQuery='',historyFrom='',historyTo='';
let calYear=new Date().getFullYear(),calMonth=new Date().getMonth()+1,selectedDay=today();
let dashMonth=monthKey(today());
let datePickerOpen=false,datePickerYear=new Date().getFullYear(),datePickerMonth=new Date().getMonth()+1;
try{let v=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(v))items=v}catch(e){}
const saveData=()=>{try{localStorage.setItem(KEY,JSON.stringify(items))}catch(e){alert('บันทึกไม่สำเร็จ: พื้นที่จัดเก็บอาจไม่เพียงพอ')}};
const btn=(label,fn,cls='')=>`<button class="btn ${cls}" onclick="${fn}">${label}</button>`;
const cats=()=>type==='income'?['น้ำผึ้ง','ไขผึ้ง','พันธุ์ผึ้ง/นางพญา','บริการผสมเกสร','ผลิตภัณฑ์แปรรูป','อื่นๆ']:['อาหารผึ้ง/อาหารเสริม','น้ำตาลและวัตถุดิบ','ยาและสุขภาพผึ้ง','อุปกรณ์และรังผึ้ง','แผ่นรวงผึ้ง','ค่าแรง','ค่าเดินทาง/ขนส่ง','ค่าเช่าพื้นที่','อื่นๆ'];
function go(s,menuIndex){screen=s;const defaults={home:0,add:1,history:2,calendar:3,reports:4,learning:7,more:8};sidebarActive=Number.isInteger(menuIndex)?menuIndex:(defaults[s]??0);document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.screen===s));render()}
document.querySelectorAll('.tab').forEach(x=>x.addEventListener('click',()=>{if(x.dataset.screen==='add')newItem();else go(x.dataset.screen)}));
function sorted(){return [...items].sort((a,b)=>b.date.localeCompare(a.date)||(b.createdAt||0)-(a.createdAt||0))}
function tx(x){let inc=x.type==='income';return `<div class="tx"><div class="txicon" style="background:${inc?'#e7f3e9':'#fbe9e5'}">${inc?'↙':'↗'}</div><div class="txbody"><div class="txtitle">${esc(x.category)}</div><div class="txsub">${esc(x.note|| (inc?'รายรับ':'รายจ่าย'))} · ${esc(thaiDate(x.date))}</div><div style="margin-top:6px"><span class="link" onclick="editItem('${x.id}')">แก้ไข</span>　<span class="link" style="color:#c65343" onclick="delItem('${x.id}')">ลบ</span></div></div><div class="txamount" style="color:${inc?'#39845a':'#c65343'}">${inc?'+':'−'}฿${money(x.amount)}</div></div>`}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function breakdownHTML(list,kind,title,color){
 let totals={};list.filter(x=>x.type===kind).forEach(x=>{let k=x.category||'ไม่ระบุหมวดหมู่';totals[k]=(totals[k]||0)+Number(x.amount||0)});
 let rows=Object.entries(totals).sort((a,b)=>b[1]-a[1]),grand=rows.reduce((s,x)=>s+x[1],0),max=Math.max(1,...rows.map(x=>x[1]));
 return `<div class="card"><h2>${title}</h2>${rows.length?rows.map(([name,value])=>`<div class="hrow"><div class="hmeta"><span>${esc(name)}</span><b>฿${money(value)} <small>(${grand?(value/grand*100).toFixed(1):'0.0'}%)</small></b></div><div class="htrack"><div class="hfill" style="width:${value/max*100}%;background:${color}"></div></div></div>`).join(''):`<div class="smallmuted">ยังไม่มีข้อมูลในช่วงเวลานี้</div>`}<div class="smallmuted" style="margin-top:8px">รวม ฿${money(grand)} · ${rows.length} หมวดหมู่</div></div>`;
}
function makeMonthlyChart(data){let max=Math.max(1,...data.flatMap(x=>[x.income,x.expense]));return `<div class="chart">${data.map(x=>`<div style="flex:1;min-width:0"><div class="barcol"><div class="bar" title="รายรับ ฿${money(x.income)}" style="height:${Math.max(2,x.income/max*110)}px;background:#39845a"></div><div class="bar" title="รายจ่าย ฿${money(x.expense)}" style="height:${Math.max(2,x.expense/max*110)}px;background:#c65343"></div></div><div class="barlabel">${x.label}</div></div>`).join('')}</div>`}
function render(){
let app=$('#app'), sortedItems=sorted(), thisMonth=monthKey(today()), monthly=items.filter(x=>monthKey(x.date)===thisMonth), inc=sum(monthly,'income'),exp=sum(monthly,'expense'),balance=sum(items,'income')-sum(items,'expense');
let yearValues=[new Date().getFullYear(),...items.map(x=>Number(String(x.date||'').slice(0,4))).filter(Number.isFinite)], minYear=Math.min(...yearValues)-1, maxYear=Math.max(...yearValues)+1, years=Array.from({length:maxYear-minYear+1},(_,i)=>String(maxYear-i));
let chosen=`${year}-${month}`, pi=items.filter(x=>period==='month'?monthKey(x.date)===chosen:x.date.startsWith(year));
if(screen==='home'){
let [dashY,dashM]=dashMonth.split('-').map(Number), dashboardItems=items.filter(x=>monthKey(x.date)===dashMonth), dashIncome=sum(dashboardItems,'income'),dashExpense=sum(dashboardItems,'expense'),dashNet=dashIncome-dashExpense,dashRate=dashIncome?dashNet/dashIncome*100:0;
let sixMonths=Array.from({length:6},(_,i)=>{let d=new Date(dashY,dashM-1-5+i,1),key=`${d.getFullYear()}-${pad(d.getMonth()+1)}`,list=items.filter(x=>monthKey(x.date)===key);return {label:['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'][d.getMonth()],income:sum(list,'income'),expense:sum(list,'expense')}});
let max6=Math.max(1,...sixMonths.flatMap(x=>[x.income,x.expense]));
let expenseCats={};dashboardItems.filter(x=>x.type==='expense').forEach(x=>expenseCats[x.category||'อื่นๆ']=(expenseCats[x.category||'อื่นๆ']||0)+Number(x.amount||0));let expRows=Object.entries(expenseCats).sort((a,b)=>b[1]-a[1]);
let beeIncome={};dashboardItems.filter(x=>x.type==='income').forEach(x=>beeIncome[x.category||'อื่นๆ']=(beeIncome[x.category||'อื่นๆ']||0)+Number(x.amount||0));
let palette=['#f3a51b','#3998d8','#9464c8','#4caa57','#d36b50'];let expTotal=expRows.reduce((a,x)=>a+x[1],0),angle=0,stops=expRows.map((x,i)=>{let from=angle;angle+=expTotal?x[1]/expTotal*360:0;return `${palette[i%palette.length]} ${from}deg ${angle}deg`}).join(', ');
let recent=sortedItems.slice(0,4),monthLabel=thaiMonth(dashY,dashM),monthOptionKeys=new Set([monthKey(today()),dashMonth,...items.map(x=>monthKey(x.date)).filter(k=>/^\d{4}-\d{2}$/.test(k))]);for(let i=0;i<18;i++){let d=new Date(new Date().getFullYear(),new Date().getMonth()-i,1);monthOptionKeys.add(`${d.getFullYear()}-${pad(d.getMonth()+1)}`)}let monthsOptions=[...monthOptionKeys].sort((a,b)=>b.localeCompare(a)).map(k=>{let [oy,om]=k.split('-').map(Number);return `<option value="${k}" ${k===dashMonth?'selected':''}>${thaiMonth(oy,om)}</option>`}).join('');
let topExpense=expRows[0],topIncome=Object.entries(beeIncome).sort((a,b)=>b[1]-a[1])[0];
let ring=expTotal?`conic-gradient(${stops})`:'#e9e2d8';
app.innerHTML=`<div class="dashboard-shell">
<aside class="dashboard-sidebar"><div class="side-brand"><div class="side-bee">🐝</div><div><b>BeePocketBudget</b><small>สมุดบัญชีเกษตรกรผู้เลี้ยงผึ้ง</small></div></div>
<button class="side-link active" onclick="go('home')">🏠 <span>หน้าแรก<br><small>Dashboard</small></span></button>
<button class="side-link" onclick="newItem()">＋ <span>เพิ่มรายการ</span></button>
<button class="side-link" onclick="go('history')">☷ <span>ประวัติรายการ</span></button>
<button class="side-link" onclick="go('calendar')">▦ <span>ปฏิทินบัญชี</span></button>
<button class="side-link" onclick="go('reports')">▥ <span>วิเคราะห์การเงิน</span></button>
<button class="side-link" onclick="go('reports')">📄 <span>รายงาน</span></button>
<button class="side-link" onclick="go('reports')">🐝 <span>ข้อมูลธุรกิจผึ้ง</span></button>
<button class="side-link" onclick="go('learning')">▣ <span>ศูนย์การเรียนรู้</span></button>
<button class="side-link" onclick="go('more')">☁ <span>สำรอง/กู้คืนข้อมูล</span></button>
<button class="side-link" onclick="go('more')">⚙ <span>ตั้งค่าและเกี่ยวกับ</span></button>
<div class="side-foot">🌿 ใช้งานได้ทั้งออนไลน์และออฟไลน์</div></aside>
<section class="dashboard-main">
<div class="dashboard-banner"><div class="banner-title"><div class="banner-icon">🐝</div><div><strong>BeePocketBudget</strong><span>สมุดบัญชีสำหรับเกษตรกรผู้เลี้ยงผึ้ง</span></div><b class="version-pill">v3.6.0</b></div><div class="banner-art">🌼　🐝　🍯</div></div>
<div class="dash-title-row"><div><div class="eyebrow">ภาพรวมทางการเงิน</div><h1>ภาพรวมทางการเงิน</h1></div><label class="dash-month-picker">▦ <select aria-label="เลือกเดือน Dashboard" onchange="changeDashMonth(this.value)">${monthsOptions}</select></label></div>
<div class="dash-kpis"><div class="dash-kpi income-kpi"><span>🪙　รายรับรวม</span><strong>฿${money(dashIncome)}</strong><small>เดือน ${monthLabel}</small></div><div class="dash-kpi expense-kpi"><span>🛒　รายจ่ายรวม</span><strong>฿${money(dashExpense)}</strong><small>เดือน ${monthLabel}</small></div><div class="dash-kpi net-kpi"><span>⚖️　ผลต่าง (กำไร/ขาดทุน)</span><strong>฿${money(dashNet)}</strong><small>${dashNet>=0?'ผลต่างเป็นบวก':'ผลต่างติดลบ'}</small></div><div class="dash-kpi balance-kpi"><span>👛　ยอดเงินคงเหลือสะสม</span><strong>฿${money(balance)}</strong><small>รายรับสะสม − รายจ่ายสะสม</small></div></div>
<div class="dash-panels"><section class="dash-panel trend-panel"><h2>📊 แนวโน้มรายรับ–รายจ่าย (6 เดือน)</h2><div class="dash-legend"><span><i style="background:#54b96b"></i>รายรับ</span><span><i style="background:#ed6558"></i>รายจ่าย</span></div><div class="dash-chart">${sixMonths.map(x=>`<div class="dash-chart-col"><div class="dash-chart-bars"><i title="รายรับ ฿${money(x.income)}" style="height:${Math.max(2,x.income/max6*128)}px;background:#54b96b"></i><i title="รายจ่าย ฿${money(x.expense)}" style="height:${Math.max(2,x.expense/max6*128)}px;background:#ed6558"></i></div><small>${x.label}</small></div>`).join('')}</div></section>
<section class="dash-panel expense-panel"><h2>🟢 สัดส่วนค่าใช้จ่ายตามหมวดหมู่</h2><small class="panel-sub">เดือน ${monthLabel}</small><div class="expense-visual"><div class="donut" style="background:${ring}"><div><b>รวม</b><strong>฿${money(expTotal)}</strong></div></div><div class="donut-legend">${expRows.length?expRows.slice(0,5).map(([name,val],i)=>`<div><i style="background:${palette[i%palette.length]}"></i><span>${esc(name)}<b>฿${money(val)} (${expTotal?(val/expTotal*100).toFixed(0):0}%)</b></span></div>`).join(''):'<span class="smallmuted">ยังไม่มีรายจ่ายในเดือนนี้</span>'}</div></div></section></div>
<div class="dash-panels lower-panels"><section class="dash-panel summary-panel"><h2>🎯 สรุปภาพรวมเดือนนี้</h2><div class="summary-line">💰 <span>แหล่งรายรับหลัก</span><b>${topIncome?`${esc(topIncome[0])} (฿${money(topIncome[1])})`:'ยังไม่มีข้อมูล'}</b></div><div class="summary-line">🛒 <span>ค่าใช้จ่ายสูงสุด</span><b>${topExpense?`${esc(topExpense[0])} (฿${money(topExpense[1])})`:'ยังไม่มีข้อมูล'}</b></div><div class="summary-line">📈 <span>อัตราคงเหลือจากรายรับ</span><b>${dashIncome?dashRate.toFixed(1)+'%':'—'}</b></div></section>
<section class="dash-panel bee-panel"><h2>🐝 ข้อมูลธุรกิจผึ้ง (สรุปจากบัญชี)</h2><div class="bee-metrics">${[['น้ำผึ้ง','🍯'],['ไขผึ้ง','⬡'],['พันธุ์ผึ้ง/นางพญา','🐝']].map(([name,ico])=>{let val=beeIncome[name]||0;return `<div><span>${ico}</span><small>รายได้${name}</small><b>฿${money(val)}</b></div>`}).join('')}</div><small class="panel-sub">ยอดรวมจากรายการรายรับที่บันทึกในเดือนนี้</small></section></div>
<div class="dash-panels lower-panels"><section class="dash-panel recent-panel"><div class="panel-heading"><h2>☷ รายการล่าสุด</h2><button onclick="go('history')">ดูทั้งหมด →</button></div>${recent.length?recent.map(x=>`<div class="recent-row"><span class="recent-date">${thaiDate(x.date,{short:true})}</span><span class="recent-icon">${x.type==='income'?'🍯':'🧺'}</span><span class="recent-desc"><b>${esc(x.category)}</b><small>${x.type==='income'?'รายรับ':'รายจ่าย'} · ${esc(x.note||'')}</small></span><strong class="${x.type==='income'?'positive':'negative'}">${x.type==='income'?'+':'−'}฿${money(x.amount)}</strong></div>`).join(''):'<div class="empty">ยังไม่มีรายการบันทึก</div>'}</section>
<section class="dash-panel status-panel"><h2>📈 สรุปสถานะธุรกิจ</h2><div class="status-box"><p>${dashNet>=0?'✅':'⚠️'} ${dashIncome||dashExpense?`ผลต่างทางการเงินเดือนนี้ ฿${money(dashNet)}`:'ยังไม่มีข้อมูลทางการเงินในเดือนนี้'}</p><p>✅ บันทึกรายการแล้ว ${dashboardItems.length} รายการ</p><p>✅ ${dashIncome?'อัตราคงเหลือ '+dashRate.toFixed(1)+'%':'เริ่มบันทึกรายรับเพื่อดูตัวชี้วัด'}</p></div></section></div>
<div class="dashboard-footer">🐝 <b>BeePocketBudget v3.6.0</b>　|　สมุดบัญชีสำหรับเกษตรกรผู้เลี้ยงผึ้ง　|　ใช้งานได้ทั้งออนไลน์และออฟไลน์ (PWA)　|　🔒 ข้อมูลบันทึกในอุปกรณ์ของคุณ</div>
</section></div>`;
}
if(screen==='add'){
let categoryOptions=[...cats(),...(cats().includes(formCat)?[]:[formCat])];let vals=categoryOptions.map(c=>`<button class="chip ${formCat===c?'selected':''}" onclick="formCat='${c}';render()">${c}</button>`).join('');
app.innerHTML=`<div class="eyebrow">${editing?'แก้ไขรายการ':'บันทึกรายการใหม่'}</div><h1>${editing?'แก้ไขข้อมูล':'วันนี้ฟาร์มมีรายการอะไร?'}</h1>
<div class="switch"><button type="button" class="${type==='income'?'selected':''}" onclick="window.setEntryType('income')">＋ รายรับ</button><button type="button" class="${type==='expense'?'selected':''}" onclick="window.setEntryType('expense')">− รายจ่าย</button></div>
<label>จำนวนเงิน (บาท) *</label><input id="amount" class="amount" inputmode="decimal" placeholder="0.00" value="${esc(formAmount)}" oninput="formAmount=this.value">
<label>หมวดหมู่</label><div class="chips">${vals}</div><label>วันที่ทำรายการ</label><div class="datepick"><button type="button" class="date-display" onclick="openDatePicker()" aria-label="เลือกวันที่ ${thaiDate(formDate)}" aria-haspopup="dialog" aria-expanded="${datePickerOpen?'true':'false'}">${thaiDate(formDate)} <span aria-hidden="true" style="float:right;color:var(--brown)">▦</span></button><button type="button" class="chip" onclick="formDate=today();datePickerOpen=false;render()">วันนี้</button></div><div class="smallmuted">วันที่แสดงเป็น พ.ศ. และบันทึกข้อมูลด้วยรูปแบบเดิม</div>${datePickerOpen?datePickerHTML():''}<label>รายละเอียดเพิ่มเติม</label><input id="note" placeholder="เช่น ขายน้ำผึ้ง 5 กิโลกรัม" value="${esc(formNote)}" oninput="formNote=this.value">
${btn(editing?'บันทึกการแก้ไข':'บันทึกรายการ','saveItem()')}${btn('ยกเลิก',"editing=null;newItem()",'soft')}`;
}
if(screen==='history'){
let list=sortedItems.filter(x=>(filter==='all'||x.type===filter)&&(!historyQuery||[x.category,x.note,x.date,thaiDate(x.date)].join(' ').toLowerCase().includes(historyQuery.toLowerCase()))&&(!historyFrom||x.date>=historyFrom)&&(!historyTo||x.date<=historyTo));
app.innerHTML=`<div class="eyebrow">สมุดบัญชีฟาร์ม</div><h1>ประวัติรายการ</h1><div class="chips">${[['all','ทั้งหมด'],['income','รายรับ'],['expense','รายจ่าย']].map(([v,l])=>`<button class="chip ${filter===v?'selected':''}" onclick="filter='${v}';render()">${l}</button>`).join('')}</div>
<div class="card history-filter"><h2>ค้นหาและกรองรายการ</h2><label for="historySearch">ค้นหาหมวดหมู่หรือรายละเอียด</label><input id="historySearch" placeholder="เช่น น้ำผึ้ง น้ำตาล ค่าแรง" value="${esc(historyQuery)}" oninput="historyQuery=this.value;renderHistoryResults()"><div class="grid" style="margin-top:8px"><div><label for="historyFrom">ตั้งแต่วันที่</label><input id="historyFrom" type="date" value="${historyFrom}" onchange="historyFrom=this.value;render()"></div><div><label for="historyTo">ถึงวันที่</label><input id="historyTo" type="date" value="${historyTo}" onchange="historyTo=this.value;render()"></div></div><button class="chip" onclick="historyQuery='';historyFrom='';historyTo='';filter='all';render()">ล้างตัวกรอง</button></div>
<div class="grid"><div class="card"><div class="klabel">จำนวนรายการที่พบ</div><div class="kvalue">${list.length}</div></div><div class="card"><div class="klabel">รายรับตามตัวกรอง</div><div class="kvalue" style="color:#39845a">฿${money(sum(list,'income'))}</div></div><div class="card"><div class="klabel">รายจ่ายตามตัวกรอง</div><div class="kvalue" style="color:#c65343">฿${money(sum(list,'expense'))}</div></div><div class="card"><div class="klabel">สุทธิ</div><div class="kvalue">฿${money(sum(list,'income')-sum(list,'expense'))}</div></div></div>
<div class="smallmuted">แสดง ${list.length} จากทั้งหมด ${items.length} รายการ</div>${list.map(tx).join('')||'<div class="empty">ไม่พบรายการตามเงื่อนไข</div>'}${btn('ส่งออกรายการที่กรองเป็น CSV','exportHistoryCSV()','soft')}${btn('＋ เพิ่มรายการใหม่','newItem()')}`;
}
if(screen==='calendar'){
 let first=new Date(calYear,calMonth-1,1),offset=first.getDay(),daysInMonth=new Date(calYear,calMonth,0).getDate();
 let monthLabel=thaiMonth(calYear,calMonth);
 let start=new Date(calYear,calMonth-1,1-offset),cells=Array.from({length:42},(_,i)=>{let d=new Date(start);d.setDate(start.getDate()+i);let key=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;let dayItems=items.filter(x=>x.date===key),hasIncome=dayItems.some(x=>x.type==='income'),hasExpense=dayItems.some(x=>x.type==='expense');return {key,date:d,dayItems,hasIncome,hasExpense,inMonth:d.getMonth()+1===calMonth};});
 let chosenItems=sortedItems.filter(x=>x.date===selectedDay),dayIncome=sum(chosenItems,'income'),dayExpense=sum(chosenItems,'expense');
 app.innerHTML=`<div class="eyebrow">ปฏิทินกิจกรรมทางการเงิน</div><h1>ปฏิทินรายรับ–รายจ่าย</h1>
 <div class="card"><div class="calendar-head"><button class="calnav" aria-label="เดือนก่อน" onclick="shiftCalendar(-1)">‹</button><div style="text-align:center"><h2 style="margin:0">${monthLabel}</h2><div class="smallmuted">พ.ศ. ${calYear+543}</div></div><button class="calnav" aria-label="เดือนถัดไป" onclick="shiftCalendar(1)">›</button></div>
 <div class="actions" style="margin:12px 0"><button class="chip" onclick="calendarToday()">วันนี้</button><button class="chip" onclick="calYear=new Date().getFullYear();calMonth=new Date().getMonth()+1;selectedDay=today();render()">กลับเดือนปัจจุบัน</button></div>
 <div class="calgrid">${['อา','จ','อ','พ','พฤ','ศ','ส'].map(x=>`<div class="calweekday">${x}</div>`).join('')}${cells.map(c=>`<button class="calday ${c.inMonth?'':'muted'} ${c.key===today()?'today':''} ${c.key===selectedDay?'selected':''}" aria-label="${c.key}" onclick="selectCalendarDay('${c.key}')">${c.date.getDate()}<span class="caldots">${c.hasIncome?'<i class="caldot" style="background:#39845a"></i>':''}${c.hasExpense?'<i class="caldot" style="background:#c65343"></i>':''}</span></button>`).join('')}</div>
 <div class="callegend" style="margin-top:12px"><span><i class="caldot" style="background:#39845a"></i> มีรายรับ</span><span><i class="caldot" style="background:#c65343"></i> มีรายจ่าย</span><span>ขอบสีทอง = วันนี้</span></div></div>
 <div class="card"><div class="rowhead"><h2 style="margin:0">รายการวันที่ ${thaiDate(selectedDay)}</h2></div><div class="grid"><div><div class="klabel">รายรับ</div><div class="calamount" style="color:#39845a">฿${money(dayIncome)}</div></div><div><div class="klabel">รายจ่าย</div><div class="calamount" style="color:#c65343">฿${money(dayExpense)}</div></div><div><div class="klabel">สุทธิ</div><div class="calamount" style="color:${dayIncome-dayExpense>=0?'#39845a':'#c65343'}">฿${money(dayIncome-dayExpense)}</div></div></div>${chosenItems.map(tx).join('')||'<div class="empty">วันนี้ยังไม่มีรายการบันทึก</div>'}${btn('＋ เพิ่มรายการในวันนี้',`newItemForDate('${selectedDay}')`)}</div>`;
}
if(screen==='reports'){
let chart=Array.from({length:12},(_,i)=>{let m=`${year}-${pad(i+1)}`,a=items.filter(x=>monthKey(x.date)===m);return {label:['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'][i],income:sum(a,'income'),expense:sum(a,'expense')}});
let totals={income:sum(pi,'income'),expense:sum(pi,'expense')},net=totals.income-totals.expense;
let periodTitle=period==='month'?monthName(chosen):`ปี ${Number(year)+543}`;
app.innerHTML=`<div class="eyebrow">รายงานและการวิเคราะห์</div><h1>วิเคราะห์รายได้และต้นทุนฟาร์มผึ้ง</h1><div class="switch"><button class="${period==='month'?'selected':''}" onclick="period='month';render()">รายเดือน</button><button class="${period==='year'?'selected':''}" onclick="period='year';render()">รายปี</button></div>
${period==='year'?`<label>เลือกปี</label><div class="chips">${years.map(y=>`<button class="chip ${year===y?'selected':''}" onclick="year='${y}';render()">${Number(y)+543}</button>`).join('')}</div><div class="card"><h2>แนวโน้มรายรับ–รายจ่าย 12 เดือน (${Number(year)+543})</h2>${makeMonthlyChart(chart)}<div class="smallmuted"><span style="color:#39845a">● รายรับ</span>　<span style="color:#c65343">● รายจ่าย</span></div></div><div class="card"><h2>สรุปรายรับ–รายจ่ายรายเดือน</h2><div class="table-wrap"><table class="report-table"><thead><tr><th>เดือน</th><th>รายรับ</th><th>รายจ่าย</th><th>สุทธิ</th></tr></thead><tbody>${chart.map((r,i)=>`<tr><td>${['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'][i]}</td><td class="positive">฿${money(r.income)}</td><td class="negative">฿${money(r.expense)}</td><td>฿${money(r.income-r.expense)}</td></tr>`).join('')}</tbody></table></div></div>`:`<label>เลือกเดือน</label><div class="chips">${Array.from({length:12},(_,i)=>pad(i+1)).map(m=>`<button class="chip ${month===m?'selected':''}" onclick="month='${m}';render()">${m}</button>`).join('')}</div><label>เลือกปี</label><div class="chips">${years.map(y=>`<button class="chip ${year===y?'selected':''}" onclick="year='${y}';render()">${Number(y)+543}</button>`).join('')}</div>`}
<div class="grid"><div class="card"><div class="klabel">รายได้รวม</div><div class="kvalue" style="color:#39845a">฿${money(totals.income)}</div></div><div class="card"><div class="klabel">ต้นทุน/รายจ่ายรวม</div><div class="kvalue" style="color:#c65343">฿${money(totals.expense)}</div></div><div class="card"><div class="klabel">กำไร/ขาดทุนสุทธิ</div><div class="kvalue" style="color:${net>=0?'#39845a':'#c65343'}">฿${money(net)}</div></div><div class="card"><div class="klabel">จำนวนรายการ</div><div class="kvalue">${pi.length}</div></div></div>
${breakdownHTML(pi,'income','โครงสร้างรายได้จากการเลี้ยงผึ้ง','#39845a')}
${breakdownHTML(pi,'expense','วิเคราะห์ต้นทุนและค่าใช้จ่ายการเลี้ยงผึ้ง','#c65343')}
<div class="card"><h2>ตัวชี้วัดทางการเงิน</h2><div class="hmeta"><span>อัตรากำไรสุทธิต่อรายได้</span><b>${totals.income?(net/totals.income*100).toFixed(1):'0.0'}%</b></div><div class="hmeta"><span>ต้นทุนต่อรายได้</span><b>${totals.income?(totals.expense/totals.income*100).toFixed(1):'0.0'}%</b></div><div class="hmeta"><span>รายได้ต่อค่าใช้จ่าย 1 บาท</span><b>${totals.expense?(totals.income/totals.expense).toFixed(2):'—'} บาท</b></div><p class="smallmuted">คำนวณจากรายการที่บันทึกในช่วง ${esc(periodTitle)} เท่านั้น ตัวเลขนี้เป็นผลต่างรายรับและรายจ่าย ไม่ใช่กำไรทางบัญชีที่ผ่านการปรับรายการคงค้าง</p></div>${btn('พิมพ์ / บันทึกเป็น PDF','printReport()')}${btn('ดาวน์โหลดรายงานเป็น CSV','exportReportCSV()','soft')}`;
}
if(screen==='learning'){learningRender();}
if(screen==='more'){
app.innerHTML=`<div class="eyebrow">จัดการข้อมูล</div><h1>เพิ่มเติม</h1><div class="card"><h2>🐝 เรียนรู้การใช้งาน</h2><p class="smallmuted">เรียนรู้ทีละขั้นตอน พร้อมภาพหน้าจอ เสียงบรรยาย และแบบทดสอบ 7 บท</p><button class="btn" onclick="go('learning')">เปิด Learning Center</button></div><h2>สำรองและกู้คืนข้อมูล</h2><div class="card"><h2>ข้อมูลของคุณอยู่ในอุปกรณ์นี้</h2><p class="smallmuted">ข้อมูลเก็บอยู่ในอุปกรณ์นี้ ไม่ได้ส่งขึ้นคลาวด์ ควรดาวน์โหลดไฟล์สำรองเก็บไว้นอกโทรศัพท์เป็นประจำ</p><div class="grid"><div><div class="klabel">รายการทั้งหมด</div><div class="kvalue">${items.length} รายการ</div></div><div><div class="klabel">รายรับสะสม</div><div class="kvalue" style="color:#39845a">฿${money(sum(items,'income'))}</div></div><div><div class="klabel">รายจ่ายสะสม</div><div class="kvalue" style="color:#c65343">฿${money(sum(items,'expense'))}</div></div><div><div class="klabel">ยอดสุทธิ</div><div class="kvalue">฿${money(sum(items,'income')-sum(items,'expense'))}</div></div></div>${btn('⬇ ดาวน์โหลดไฟล์สำรอง JSON','backup()')}<label class="btn soft" for="restoreFile" style="display:block;position:relative;text-align:center;cursor:pointer;overflow:hidden">⬆ เลือกไฟล์ JSON เพื่อกู้คืน<input id="restoreFile" type="file" accept=".json,application/json,text/json" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer" onchange="restore(event)"></label><p class="smallmuted">ไฟล์สำรองประกอบด้วยรายการรายรับ–รายจ่าย หมวดหมู่ วันที่ และรายละเอียด สามารถนำกลับมาใช้ในแอปนี้ได้</p></div><div class="card"><h2>แนวทางป้องกันข้อมูลสูญหาย</h2><ul class="smallmuted"><li>สำรองข้อมูลหลังบันทึกบัญชีเป็นประจำ</li><li>เก็บไฟล์ JSON ไว้ใน Files, iCloud Drive หรือคอมพิวเตอร์</li><li>ก่อนกู้คืน ระบบจะให้เลือกรวมรายการหรือแทนที่ข้อมูลเดิม</li><li>ควรทดลองกู้คืนจากไฟล์สำรองเป็นระยะ</li></ul></div><div class="card"><h2>เกี่ยวกับแอป</h2><p class="smallmuted">BeePocketBudget PWA · Version 3.5.0</p><p class="smallmuted">ระบบทำงานแบบออฟไลน์ได้หลังโหลดแอปครั้งแรก ข้อมูลไม่ซิงก์ข้ามอุปกรณ์โดยอัตโนมัติ</p><p class="smallmuted"><a href="./PRIVACY-TH.html" target="_blank" rel="noopener">อ่านนโยบายความเป็นส่วนตัว</a></p></div>`;
}
}

function sharedSidebar(){
 const links=[
  ['home','🏠','หน้าแรก','Dashboard'],
  ['add','＋','เพิ่มรายการ',''],
  ['history','☷','ประวัติรายการ',''],
  ['calendar','▦','ปฏิทินบัญชี',''],
  ['reports','▥','วิเคราะห์การเงิน',''],
  ['reports','📄','รายงาน',''],
  ['reports','🐝','ข้อมูลธุรกิจผึ้ง',''],
  ['learning','▣','ศูนย์การเรียนรู้',''],
  ['more','☁','สำรอง/กู้คืนข้อมูล',''],
  ['more','⚙','ตั้งค่าและเกี่ยวกับ','']
 ];
 return `<aside class="dashboard-sidebar"><div class="side-brand"><div class="side-bee">🐝</div><div><b>BeePocketBudget</b><small>สมุดบัญชีเกษตรกรผู้เลี้ยงผึ้ง</small></div></div>${links.map(([target,icon,label,sub],i)=>`<button class="side-link ${sidebarActive===i?'active':''}" onclick="${target==='add'?'newItem()':`go('${target}',${i})`}">${icon} <span>${label}${sub?`<br><small>${sub}</small>`:''}</span></button>`).join('')}<div class="side-foot">🌿 ใช้งานได้ทั้งออนไลน์และออฟไลน์</div></aside>`;
}
const renderOriginal=render;
render=function(){
 renderOriginal();
 if(screen!=='home'){
  const app=$('#app');
  if(app && !app.querySelector('.dashboard-shell')){
   app.innerHTML=`<div class="dashboard-shell">${sharedSidebar()}<section class="dashboard-main page-content">${app.innerHTML}</section></div>`;
  }
 }
};

window.changeDashMonth=function(value){if(/^\d{4}-\d{2}$/.test(value)){dashMonth=value;render()}};
let formCat='น้ำผึ้ง',formAmount='',formDate=today(),formNote='';
window.setEntryType=function(nextType){if(nextType!=='income'&&nextType!=='expense')return;type=nextType;formCat=nextType==='income'?'น้ำผึ้ง':'อาหารผึ้ง/อาหารเสริม';render()};
function newItem(){editing=null;type='income';formCat='น้ำผึ้ง';formAmount='';formDate=today();formNote='';datePickerOpen=false;go('add')}
function newItemForDate(date){newItem();formDate=date;render()}
function openDatePicker(){let d=/^\d{4}-\d{2}-\d{2}$/.test(formDate)?new Date(formDate+'T00:00:00'):new Date();datePickerYear=d.getFullYear();datePickerMonth=d.getMonth()+1;datePickerOpen=true;render()}
function shiftDatePicker(delta){let d=new Date(datePickerYear,datePickerMonth-1+delta,1);datePickerYear=d.getFullYear();datePickerMonth=d.getMonth()+1;render()}
function chooseFormDate(iso){formDate=iso;datePickerOpen=false;render()}
function datePickerHTML(){let first=new Date(datePickerYear,datePickerMonth-1,1),start=new Date(datePickerYear,datePickerMonth-1,1-((first.getDay()+6)%7)),cells=Array.from({length:42},(_,i)=>{let d=new Date(start);d.setDate(start.getDate()+i);let key=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;return {d,key,inMonth:d.getMonth()+1===datePickerMonth}});return `<section class="date-picker-panel" role="dialog" aria-label="ปฏิทินเลือกวันที่"><div class="calendar-head"><button type="button" class="calnav" onclick="shiftDatePicker(-1)" aria-label="เดือนก่อนหน้า">‹</button><strong>${thaiMonth(datePickerYear,datePickerMonth)}</strong><button type="button" class="calnav" onclick="shiftDatePicker(1)" aria-label="เดือนถัดไป">›</button></div><div class="date-picker-grid">${['จ','อ','พ','พฤ','ศ','ส','อา'].map(x=>`<span class="calweekday">${x}</span>`).join('')}${cells.map(c=>`<button type="button" class="date-picker-day ${c.inMonth?'':'muted'} ${c.key===formDate?'selected':''} ${c.key===today()?'today':''}" aria-label="${thaiDate(c.key)}" aria-pressed="${c.key===formDate?'true':'false'}" onclick="chooseFormDate('${c.key}')">${c.d.getDate()}</button>`).join('')}</div><div class="date-picker-actions"><button type="button" class="chip" onclick="formDate=today();datePickerOpen=false;render()">วันนี้</button><button type="button" class="chip" onclick="datePickerOpen=false;render()">ปิด</button></div><div class="smallmuted" style="margin-top:8px">เลือกวันที่ · แสดงผลเป็น พ.ศ.</div></section>`}
function shiftCalendar(delta){let d=new Date(calYear,calMonth-1+delta,1);calYear=d.getFullYear();calMonth=d.getMonth()+1;selectedDay=`${calYear}-${pad(calMonth)}-01`;render()}
function calendarToday(){let d=new Date();calYear=d.getFullYear();calMonth=d.getMonth()+1;selectedDay=today();render()}
function selectCalendarDay(date){selectedDay=date;let d=new Date(date+'T00:00:00');calYear=d.getFullYear();calMonth=d.getMonth()+1;render()}
function editItem(id){let x=items.find(y=>y.id===id);if(!x)return;editing=id;type=x.type;formCat=x.category;formAmount=String(x.amount);formDate=x.date;formNote=x.note||'';datePickerOpen=false;go('add')}
function saveItem(){let n=Number(String(formAmount).replace(/,/g,''));if(!Number.isFinite(n)||n<=0){alert('กรุณากรอกจำนวนเงินมากกว่า 0');return}if(!/^\d{4}-\d{2}-\d{2}$/.test(formDate)){alert('กรุณาใช้รูปแบบวันที่ YYYY-MM-DD');return}
if(editing)items=items.map(x=>x.id===editing?{...x,type,amount:n,category:formCat,date:formDate,note:formNote}:x);else items.unshift({id:String(Date.now()),createdAt:Date.now(),type,amount:n,category:formCat,date:formDate,note:formNote});
saveData();go('history')}
function delItem(id){let x=items.find(y=>y.id===id);if(x&&confirm(`ลบ ${x.category} จำนวน ${money(x.amount)} บาทหรือไม่?`)){items=items.filter(y=>y.id!==id);saveData();render()}}
async function backup(){
 const payload={app:'BeePocketBudget',schemaVersion:1,appVersion:'3.6.0',exportedAt:new Date().toISOString(),transactionCount:items.length,transactions:items};
 const filename=`BeePocketBudget-backup-${today()}.json`;
 const json=JSON.stringify(payload,null,2);
 try{
  const file=new File([json],filename,{type:'application/json'});
  // iOS Safari/PWA: use the native share sheet so the user can save the JSON to Files.
  if(navigator.share && navigator.canShare && navigator.canShare({files:[file]})){
   await navigator.share({files:[file],title:'BeePocketBudget backup',text:`ไฟล์สำรองข้อมูล ${items.length} รายการ`});
   return;
  }
  // Desktop and browsers supporting the download attribute.
  const blob=new Blob([json],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=filename;a.style.display='none';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
  alert(`เตรียมไฟล์สำรอง ${items.length} รายการแล้ว หากไม่พบไฟล์ในโฟลเดอร์ดาวน์โหลด ให้ลองเปิดแอปผ่าน Safari แล้วกดสำรองอีกครั้ง`);
 }catch(err){
  if(err && err.name==='AbortError')return;
  // Last-resort iOS fallback: open the JSON in a new tab, where Safari can share/save it.
  try{
   const blob=new Blob([json],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob);
   const opened=window.open(url,'_blank');
   if(opened){setTimeout(()=>URL.revokeObjectURL(url),60000);alert('เปิดไฟล์ JSON แล้ว กรุณากดปุ่มแชร์ใน Safari แล้วเลือก บันทึกไปยัง Files');}
   else {URL.revokeObjectURL(url);throw err;}
  }catch(fallbackError){alert('ยังไม่สามารถส่งออกไฟล์ได้ กรุณาเปิด BeePocketBudget ผ่าน Safari โดยตรง แล้วลองใหม่อีกครั้ง');}
 }
}
function restore(e){
 const input=e.target;
 let f=input.files&&input.files[0];if(!f)return;
 if(f.size>20*1024*1024){alert('ไฟล์มีขนาดใหญ่เกิน 20 MB');input.value='';return}
 let r=new FileReader();r.onload=()=>{try{
  let obj=JSON.parse(String(r.result||'')),data=Array.isArray(obj)?obj:(obj.transactions||obj.items||obj.data);
  if(!Array.isArray(data))throw Error('ไม่พบรายการ transactions ในไฟล์ JSON');
  if(data.length>50000)throw Error('ไฟล์มีรายการมากเกินกว่าที่รองรับ');
  let clean=data.map((x,i)=>{let amount=Number(x.amount),date=String(x.date||'');if(!['income','expense'].includes(x.type))throw Error(`รายการที่ ${i+1}: ประเภทต้องเป็น income หรือ expense`);if(!Number.isFinite(amount)||amount<=0)throw Error(`รายการที่ ${i+1}: จำนวนเงินไม่ถูกต้อง`);if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error(`รายการที่ ${i+1}: วันที่ไม่ถูกต้อง`);return {...x,id:String(x.id||`restored-${Date.now()}-${i}`),createdAt:Number(x.createdAt||Date.now()),amount,category:String(x.category||'อื่นๆ'),note:String(x.note||''),date}});
  let mode=confirm(`ตรวจพบไฟล์ ${clean.length} รายการ\n\nกด “ตกลง” เพื่อรวมกับข้อมูลปัจจุบัน (รายการ ID ซ้ำจะไม่เพิ่ม)\nกด “ยกเลิก” เพื่อแทนที่ข้อมูลปัจจุบันทั้งหมด`)?'merge':'replace';
  if(mode==='replace'&&!confirm('ยืนยันแทนที่ข้อมูลปัจจุบันหรือไม่? แนะนำให้ดาวน์โหลดไฟล์สำรองปัจจุบันก่อน')){e.target.value='';return}
  if(mode==='merge'){let ids=new Set(items.map(x=>String(x.id)));let additions=clean.filter(x=>!ids.has(String(x.id)));items=[...items,...additions];alert(`รวมข้อมูลสำเร็จ เพิ่ม ${additions.length} รายการ (ข้ามรายการ ID ซ้ำ ${clean.length-additions.length} รายการ)`)}else{items=clean;alert(`กู้คืนข้อมูลสำเร็จ ${items.length} รายการ`)}
  saveData();render();
 }catch(err){alert('กู้คืนไม่สำเร็จ: '+err.message)}finally{input.value=''}};r.onerror=()=>{alert('อ่านไฟล์ไม่สำเร็จ กรุณาลองเลือกไฟล์จากแอป Files อีกครั้ง');input.value=''};r.readAsText(f,'UTF-8')
}
function csvCell(value){let v=String(value??'');return '"'+v.replace(/"/g,'""')+'"'}
function downloadCSV(filename,rows){let csv='\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');let blob=new Blob([csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)}
function exportReportCSV(){let pi=items.filter(x=>period==='month'?monthKey(x.date)===`${year}-${month}`:x.date.startsWith(year));let rows=[['วันที่','ประเภท','หมวดหมู่','รายละเอียด','จำนวนเงิน (บาท)'],...pi.map(x=>[thaiDate(x.date),x.type==='income'?'รายรับ':'รายจ่าย',x.category,x.note||'',Number(x.amount)]),[],['สรุป','รายรับ',sum(pi,'income')],['สรุป','รายจ่าย',sum(pi,'expense')],['สรุป','สุทธิ',sum(pi,'income')-sum(pi,'expense')]];downloadCSV(`BeePocketBudget-Report-${period==='month'?`${year}-${month}`:year}.csv`,rows)}
function exportHistoryCSV(){let list=sorted().filter(x=>(filter==='all'||x.type===filter)&&(!historyQuery||[x.category,x.note,x.date,thaiDate(x.date)].join(' ').toLowerCase().includes(historyQuery.toLowerCase()))&&(!historyFrom||x.date>=historyFrom)&&(!historyTo||x.date<=historyTo));let rows=[['วันที่','ประเภท','หมวดหมู่','รายละเอียด','จำนวนเงิน (บาท)'],...list.map(x=>[thaiDate(x.date),x.type==='income'?'รายรับ':'รายจ่าย',x.category,x.note||'',Number(x.amount)])];downloadCSV(`BeePocketBudget-History-${today()}.csv`,rows)}
function renderHistoryResults(){let el=$('#historySearch');if(!el)return;let pos=el.selectionStart;historyQuery=el.value;render();let next=$('#historySearch');if(next){next.focus();next.setSelectionRange(pos,pos)}}
function printReport(){let pi=items.filter(x=>period==='month'?monthKey(x.date)===`${year}-${month}`:x.date.startsWith(year)),income=sum(pi,'income'),expense=sum(pi,'expense'),net=income-expense;let catsMap={};pi.forEach(x=>{let key=`${x.type}|${x.category||'อื่นๆ'}`;catsMap[key]=(catsMap[key]||0)+Number(x.amount||0)});let categoryRows=Object.entries(catsMap).sort((a,b)=>b[1]-a[1]).map(([key,value])=>{let [kind,name]=key.split('|');return `<tr><td>${kind==='income'?'รายรับ':'รายจ่าย'}</td><td>${esc(name)}</td><td class="num">${money(value)}</td></tr>`}).join('');let html=`<div class="report-head"><h1>BeePocketBudget</h1><h2>รายงาน${period==='month'?'ประจำเดือน '+monthName(`${year}-${month}`):'ประจำปี '+(Number(year)+543)}</h2><p>จัดทำเมื่อ ${thaiDate(today())}</p></div><div class="summary"><div><small>รายรับรวม</small><b>${money(income)} บาท</b></div><div><small>รายจ่ายรวม</small><b>${money(expense)} บาท</b></div><div><small>สุทธิ</small><b>${money(net)} บาท</b></div><div><small>จำนวนรายการ</small><b>${pi.length}</b></div></div><h3>สรุปตามหมวดหมู่</h3><table><thead><tr><th>ประเภท</th><th>หมวดหมู่</th><th class="num">จำนวนเงิน (บาท)</th></tr></thead><tbody>${categoryRows||'<tr><td colspan="3">ไม่มีข้อมูล</td></tr>'}</tbody></table><h3>รายละเอียดรายการ</h3><table><thead><tr><th>วันที่</th><th>ประเภท</th><th>หมวดหมู่</th><th>รายละเอียด</th><th class="num">จำนวนเงิน</th></tr></thead><tbody>${pi.map(x=>`<tr><td>${esc(thaiDate(x.date))}</td><td>${x.type==='income'?'รายรับ':'รายจ่าย'}</td><td>${esc(x.category)}</td><td>${esc(x.note||'')}</td><td class="num">${money(x.amount)}</td></tr>`).join('')||'<tr><td colspan="5">ไม่มีข้อมูล</td></tr>'}</tbody></table><p class="footnote">หมายเหตุ: รายงานคำนวณจากรายการที่บันทึกในแอปในช่วงเวลาที่เลือก เป็นผลต่างรายรับและรายจ่าย ไม่ใช่งบการเงินตามเกณฑ์คงค้าง</p>`;let w=window.open('','_blank');if(!w){alert('กรุณาอนุญาตให้เปิดหน้าต่างสำหรับพิมพ์รายงาน');return}w.document.write(`<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>BeePocketBudget Report</title><style>body{font-family:Tahoma,Arial,sans-serif;color:#34251c;padding:24px;max-width:1100px;margin:auto}.report-head{text-align:center}.report-head h1{color:#17633f;margin-bottom:4px}.report-head p,.footnote{color:#766b60;font-size:11px}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:22px 0}.summary>div{border:1px solid #ddd5c8;border-radius:8px;padding:12px}.summary small,.summary b{display:block}.summary b{margin-top:6px;font-size:17px}table{border-collapse:collapse;width:100%;margin:10px 0 22px;font-size:12px}th{background:#edf4ed}th,td{border:1px solid #d8d1c6;padding:7px;text-align:left}.num{text-align:right}@media print{body{padding:0}.summary{break-inside:avoid}tr{break-inside:avoid}}</style><body>${html}</body></html>`);w.document.close();w.focus();setTimeout(()=>w.print(),300)}
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
render();