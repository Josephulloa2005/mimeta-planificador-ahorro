const defaultPlan={name:"Plan de Mudanza",goalDate:"2027-06",location:"Santo Domingo Este",currency:"RD$",goal:235000,saved:0,months:6,participants:[{name:"Joseph",saved:0},{name:"Rosa",saved:0}],budget:[{category:"Vivienda y Contrato",item:"Depósitos y alquiler inicial",estimated:65000,real:0,status:"Pendiente"},{category:"Electrodomésticos",item:"Nevera, estufa y lavadora",estimated:75000,real:0,status:"Pendiente"},{category:"Mobiliario",item:"Cama, comedor y sala",estimated:55000,real:0,status:"Pendiente"},{category:"Logística",item:"Mudanza e instalaciones",estimated:20000,real:0,status:"Pendiente"},{category:"Imprevistos",item:"Reserva de contingencia",estimated:20000,real:0,status:"Pendiente"}],schedule:[{month:"2027-01",amount:39167,contributed:0,note:"Inicio del plan"},{month:"2027-02",amount:39167,contributed:0,note:"Aportes regulares"},{month:"2027-03",amount:39167,contributed:0,note:"Evaluación"},{month:"2027-04",amount:39167,contributed:0,note:"Aportes regulares"},{month:"2027-05",amount:39167,contributed:0,note:"Preparación"},{month:"2027-06",amount:39165,contributed:0,note:"Mudanza"}],emergency:{goal:30000,saved:0,used:0},reminders:{monthly:true,goal:true,review:true,day:30,time:"09:00"}};
function decodeInvite(){
 const match=location.hash.match(/^#invite=(.+)$/);if(!match)return null;
 try{const binary=atob(decodeURIComponent(match[1])),bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));return JSON.parse(new TextDecoder().decode(bytes))}catch{return null}
}
function decodeSharedInvite(){
 const match=location.hash.match(/^#share=([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/i);
 return match?{id:match[1],token:match[2]}:null
}
let plans=loadPlans();
const invitedPlan=decodeInvite();
const sharedInvite=decodeSharedInvite();
let sharedLinks=loadSharedLinks();
let activePlanId=localStorage.getItem("activeSavingsPlanId")||plans[0].id;
if(!sharedInvite&&invitedPlan&&typeof invitedPlan.goal==="number"&&Array.isArray(invitedPlan.budget)){
 activePlanId=crypto.randomUUID();plans.push({...invitedPlan,id:activePlanId,name:`${invitedPlan.name||"Plan compartido"} (copia)`});
 history.replaceState(null,"",location.pathname+location.search);
 localStorage.setItem("savingsPlans",JSON.stringify(plans));localStorage.setItem("activeSavingsPlanId",activePlanId);
}
let plan=plans.find(item=>item.id===activePlanId)||plans[0];
activePlanId=plan.id;
let cloudSyncPending=new Map();
let cloudSyncConflicts=new Set();
let cloudSaveQueue=Promise.resolve();
function reminderSettings(target=plan){if(!target.reminders)target.reminders={};target.reminders={monthly:true,goal:true,review:true,day:30,time:"09:00",...target.reminders};return target.reminders}
reminderSettings(plan);
function loadPlans(){try{const saved=JSON.parse(localStorage.getItem("savingsPlans"));if(Array.isArray(saved)&&saved.length)return saved;const old=JSON.parse(localStorage.getItem("savingsPlan"));return[{id:crypto.randomUUID(),...old||structuredClone(defaultPlan)}]}catch{return[{id:crypto.randomUUID(),...structuredClone(defaultPlan)}]}}
function loadSharedLinks(){try{const saved=JSON.parse(localStorage.getItem("savingsSharedLinks"));return saved&&typeof saved==="object"&&!Array.isArray(saved)?saved:{}}catch{return{}}}
function persistPlans(){localStorage.setItem("savingsPlans",JSON.stringify(plans));localStorage.setItem("activeSavingsPlanId",activePlanId)}
function saveLocalPlan(){const index=plans.findIndex(item=>item.id===activePlanId);if(index<0)plans.push({...plan,id:activePlanId});else plans[index]={...plan,id:activePlanId};persistPlans()}
function savePlan(){saveLocalPlan();render();if(sharedLinks[activePlanId])queueCloudSave()}
function updateSyncStatus(text){const status=document.getElementById("syncStatus");if(status)status.textContent=sharedLinks[activePlanId]?text:"Solo en este dispositivo"}
function sharedPlanUrl(id){return new URL(`./api/shared-plans/${encodeURIComponent(id)}`,location.href)}
async function getSharedPlan(id,token){const response=await fetch(sharedPlanUrl(id),{headers:{Authorization:`Bearer ${token}`}});const result=await response.json();if(!response.ok)throw new Error(result.error||"No se pudo cargar el plan compartido.");return result}
function queueCloudSave(){
 const id=activePlanId,link=sharedLinks[id];if(!link||!Number.isSafeInteger(link.version)||cloudSyncConflicts.has(id))return;
 const snapshot=structuredClone(plan);cloudSyncPending.set(id,(cloudSyncPending.get(id)||0)+1);updateSyncStatus("Guardando…");
 cloudSaveQueue=cloudSaveQueue.then(async()=>{
  if(cloudSyncConflicts.has(id))return;
  const currentLink=sharedLinks[id];if(!currentLink)return;
  const response=await fetch(sharedPlanUrl(id),{method:"PUT",headers:{"Content-Type":"application/json",Authorization:`Bearer ${currentLink.token}`},body:JSON.stringify({plan:snapshot,version:currentLink.version})});
  const result=await response.json();
  if(response.status===409){cloudSyncConflicts.add(id);if(activePlanId===id)updateSyncStatus("Hay cambios en otro dispositivo");showToast("Otro dispositivo actualizó el plan; estoy comprobando ambos cambios.");return}
  if(!response.ok)throw new Error(result.error||"No se pudo sincronizar el plan.");
  currentLink.version=result.version;currentLink.syncedPlan=snapshot;localStorage.setItem("savingsSharedLinks",JSON.stringify(sharedLinks));
  if(activePlanId===id)updateSyncStatus("Sincronizado");
 }).catch(error=>{if(activePlanId===id)updateSyncStatus("Error de sincronización");showToast(error.message)}).finally(()=>{const remaining=(cloudSyncPending.get(id)||1)-1;if(remaining)cloudSyncPending.set(id,remaining);else cloudSyncPending.delete(id)});
}
async function refreshSharedPlan(){
 const id=activePlanId,link=sharedLinks[id];if(!link||cloudSyncPending.has(id)||document.activeElement.matches("input,select,textarea"))return;
 try{
  const result=await getSharedPlan(id,link.token);if(activePlanId!==id||cloudSyncPending.has(id)||document.activeElement.matches("input,select,textarea"))return;
  const localPlan=plans.find(item=>item.id===id);
  const hasLocalEdits=link.syncedPlan&&localPlan&&JSON.stringify(localPlan)!==JSON.stringify(link.syncedPlan);
  if(result.version===link.version){if(hasLocalEdits)queueCloudSave();return}
  if(hasLocalEdits)plans.push({...localPlan,id:crypto.randomUUID(),name:`${localPlan.name} (copia local)`});
  const updated={...result.plan,id};link.version=result.version;link.syncedPlan=updated;cloudSyncConflicts.delete(id);
  localStorage.setItem("savingsSharedLinks",JSON.stringify(sharedLinks));
  const index=plans.findIndex(item=>item.id===id);if(index<0)plans.push(updated);else plans[index]=updated;
  plan=updated;persistPlans();render();updateSyncStatus("Sincronizado");
  if(hasLocalEdits)showToast("Guardé tus cambios en una copia local y cargué la versión compartida más reciente.");
 }catch(error){if(activePlanId===id){updateSyncStatus("Sin conexión");showToast(error.message)}}
}
function renderPlanSelect(){const select=document.getElementById("planSelect");select.innerHTML=plans.map(item=>`<option value="${item.id}" ${item.id===activePlanId?"selected":""}>${escapeHtml(item.name)}</option>`).join("")}
function money(value){const n=Number(value)||0;return `${plan.currency}${n.toLocaleString("es-DO",{maximumFractionDigits:0})}`}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"})[c])}
function monthLabel(value){if(!value)return"";const[y,m]=value.split("-").map(Number);return new Date(y,m-1,1).toLocaleDateString("es-DO",{month:"long",year:"numeric"})}
function rebuildSchedule(){
 const [year,month]=plan.goalDate.split("-").map(Number),end=new Date(year,month-1,1),start=new Date(year,month-1-(plan.months-1),1),existing=new Map(plan.schedule.map(row=>[row.month,row])),base=Math.floor(Math.max(0,plan.goal-plan.saved)/Math.max(1,plan.months)),remainder=Math.max(0,plan.goal-plan.saved)-base*plan.months;
 plan.schedule=Array.from({length:plan.months},(_,i)=>{const date=new Date(start.getFullYear(),start.getMonth()+i,1),key=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}`,old=existing.get(key);return{month:key,amount:base+(i===plan.months-1?remainder:0),contributed:old?.contributed||0,note:old?.note||""}});
}
function render(){
 renderPlanSelect();
 updateSyncStatus(sharedLinks[activePlanId]?"Sincronizado":"Solo en este dispositivo");
 document.body.dataset.theme=localStorage.getItem("savingsTheme")==="dark"?"dark":"light";
 document.getElementById("themeButton").textContent=document.body.dataset.theme==="dark"?"Modo claro":"Modo oscuro";
 document.getElementById("themeButton").setAttribute("aria-pressed",document.body.dataset.theme==="dark");
 document.getElementById("titleHeading").textContent=plan.name;document.getElementById("heroGoal").textContent=plan.name;document.getElementById("heroMeta").textContent=`${monthLabel(plan.goalDate)} • ${plan.location} • ${plan.months} meses`;
 document.querySelectorAll("#currencyPrefix,#currencyPrefixSaved").forEach(el=>el.textContent=plan.currency);
 document.getElementById("goalInput").value=plan.goal;document.getElementById("savedInput").value=plan.saved;document.getElementById("planNameInput").value=plan.name;document.getElementById("goalDateInput").value=plan.goalDate;document.getElementById("locationInput").value=plan.location;document.getElementById("currencyInput").value=plan.currency;document.getElementById("monthsInput").value=plan.months;
 const remaining=Math.max(0,plan.goal-plan.saved),progress=plan.goal>0?Math.min(100,plan.saved/plan.goal*100):0,monthly=plan.months>0?remaining/plan.months:0;
 document.getElementById("goalMetric").textContent=money(plan.goal);document.getElementById("savedMetric").textContent=money(plan.saved);document.getElementById("remainingMetric").textContent=money(remaining);document.getElementById("progressMetric").textContent=`${progress.toFixed(1)}%`;document.getElementById("progressLabel").textContent=`${progress.toFixed(1)}%`;document.getElementById("progressBar").style.width=`${progress}%`;document.getElementById("statusPill").textContent=progress>=100?"Meta alcanzada":progress>=70?"En buen camino":"En planificación";
 renderParticipants();renderBudget();renderSchedule(monthly);renderEmergency();renderContingency(remaining,monthly);renderReminders();
}
function renderParticipants(){document.getElementById("participantsList").innerHTML=plan.participants.map((p,i)=>`<div class="participant-row"><input value="${escapeHtml(p.name)}" data-participant-name="${i}"><input type="number" min="0" value="${p.saved||0}" data-participant-saved="${i}"><button class="remove-button" data-remove-participant="${i}">×</button></div>`).join("")}
function renderBudget(){document.getElementById("budgetTable").innerHTML=plan.budget.map((x,i)=>`<tr><td data-label="Categoría"><input value="${escapeHtml(x.category)}" data-budget-category="${i}"></td><td class="name-cell" data-label="Concepto"><input value="${escapeHtml(x.item)}" data-budget-item="${i}"></td><td data-label="Estimado"><input type="number" min="0" value="${x.estimated||0}" data-budget-estimated="${i}"></td><td data-label="Real"><input type="number" min="0" value="${x.real||0}" data-budget-real="${i}"></td><td data-label="Estado"><select data-budget-status="${i}">${["Pendiente","Cotizado","Comprado","Pagado"].map(s=>`<option ${x.status===s?"selected":""}>${s}</option>`).join("")}</select></td><td class="row-action"><button class="remove-button" aria-label="Eliminar concepto" data-remove-budget="${i}">×</button></td></tr>`).join("")}
function renderSchedule(monthly){let accumulated=0;document.getElementById("scheduleTable").innerHTML=plan.schedule.map((r,i)=>{accumulated+=Number(r.contributed)||0;const amount=Number(r.amount)||monthly,contributed=Number(r.contributed)||0;return `<tr><td data-label="Mes"><input type="month" value="${r.month||""}" data-schedule-month="${i}"></td><td data-label="Meta del mes"><input type="number" min="0" value="${Math.round(amount)}" data-schedule-amount="${i}"></td><td data-label="Aportado"><input type="number" min="0" value="${contributed}" data-schedule-contributed="${i}"></td><td data-label="Acumulado">${money(accumulated)}</td><td class="check-cell" data-label="Aporte logrado"><input type="checkbox" aria-label="Marcar aporte logrado para ${escapeHtml(monthLabel(r.month))}" ${r.contributionAchieved?"checked":""} data-contribution-achieved="${i}"></td><td class="check-cell" data-label="Meta lograda"><input type="checkbox" aria-label="Marcar meta lograda para ${escapeHtml(monthLabel(r.month))}" ${r.goalAchieved?"checked":""} data-goal-achieved="${i}"></td></tr>`}).join("")}
function renderEmergency(){const e=plan.emergency,balance=Math.max(0,(Number(e.saved)||0)-(Number(e.used)||0));document.getElementById("emergencyGoal").textContent=money(e.goal);document.getElementById("emergencyMonthly").textContent=money(e.goal/Math.max(1,plan.months));document.getElementById("emergencySaved").textContent=money(e.saved);document.getElementById("emergencyBalance").textContent=money(balance);document.getElementById("emergencyGoalInput").value=e.goal;document.getElementById("emergencySavedInput").value=e.saved;document.getElementById("emergencyUsedInput").value=e.used}
function renderReminders(){const settings=reminderSettings();document.getElementById("reminderMonthly").checked=settings.monthly;document.getElementById("reminderGoal").checked=settings.goal;document.getElementById("reminderReview").checked=settings.review;document.getElementById("reminderDay").value=settings.day;document.getElementById("reminderTime").value=settings.time;document.getElementById("reminderStatus").textContent=[settings.monthly,settings.goal,settings.review].some(Boolean)?"Avisos en la app":"Recordatorios pausados"}
function santoDomingoNow(){const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Santo_Domingo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());return Object.fromEntries(parts.filter(part=>part.type!=="literal").map(part=>[part.type,part.value]))}
function checkReminders(){const settings=reminderSettings(),now=santoDomingoNow(),yearMonth=`${now.year}-${now.month}`,daysInMonth=new Date(Number(now.year),Number(now.month),0).getDate(),targetDay=Math.min(Number(settings.day)||30,daysInMonth),targetTime=settings.time||"09:00";if(Number(now.day)!==targetDay||`${now.hour}:${now.minute}`<targetTime)return;const row=plan.schedule.find(item=>item.month===yearMonth);if(!row)return;const storageKey=`mimetaReminderSent:${plan.id}`,lastSent=localStorage.getItem(storageKey);if(lastSent===yearMonth)return;const messages=[];if(settings.monthly&&!row.contributionAchieved)messages.push(`registra tu aporte de ${monthLabel(yearMonth)}`);if(settings.goal&&!row.goalAchieved)messages.push(`revisa la meta de ${monthLabel(yearMonth)}`);if(settings.review)messages.push("revisa el progreso de tu plan");if(!messages.length)return;localStorage.setItem(storageKey,yearMonth);showReminder(`Recordatorio de ahorro: ${messages.join(", ")}.`)}
function showReminder(message){const notice=document.getElementById("reminderNotice");document.getElementById("reminderNoticeText").textContent=message;notice.hidden=false}
function renderContingency(remaining,monthly){const cards=[{title:"Plan original",detail:`${plan.months} meses`,value:monthly},...[1,2,3].map(extra=>{const months=plan.months+extra;return{title:`Extensión +${extra} mes${extra>1?"es":""}`,detail:`${months} meses`,value:remaining/months}})];document.getElementById("contingencyCards").innerHTML=cards.map(c=>`<article class="scenario-card"><span>${escapeHtml(c.detail)}</span><strong>${money(c.value)}</strong><p>${escapeHtml(c.title)}</p></article>`).join("")}
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".nav-item").forEach(x=>x.classList.remove("active"));document.querySelectorAll(".view").forEach(x=>x.classList.remove("active"));b.classList.add("active");document.getElementById(b.dataset.view).classList.add("active")}));
["goalInput","savedInput","planNameInput","goalDateInput","locationInput","currencyInput","monthsInput"].forEach(id=>document.getElementById(id).addEventListener("change",e=>{if(id==="goalInput")plan.goal=Number(e.target.value)||0;if(id==="savedInput")plan.saved=Number(e.target.value)||0;if(id==="planNameInput")plan.name=e.target.value;if(id==="goalDateInput")plan.goalDate=e.target.value;if(id==="locationInput")plan.location=e.target.value;if(id==="currencyInput")plan.currency=e.target.value;if(id==="monthsInput")plan.months=Math.max(1,Number(e.target.value)||1);if(["goalInput","savedInput","goalDateInput","monthsInput"].includes(id))rebuildSchedule();savePlan()}));
["emergencyGoalInput","emergencySavedInput","emergencyUsedInput"].forEach(id=>document.getElementById(id).addEventListener("change",e=>{if(id==="emergencyGoalInput")plan.emergency.goal=Number(e.target.value)||0;if(id==="emergencySavedInput")plan.emergency.saved=Number(e.target.value)||0;if(id==="emergencyUsedInput")plan.emergency.used=Number(e.target.value)||0;savePlan()}));
document.getElementById("addParticipant").addEventListener("click",()=>{plan.participants.push({name:"Nuevo participante",saved:0});savePlan()});
document.getElementById("addBudgetItem").addEventListener("click",()=>{plan.budget.push({category:"Nueva categoría",item:"Nuevo concepto",estimated:0,real:0,status:"Pendiente"});plan.goal=plan.budget.reduce((sum,item)=>sum+(Number(item.estimated)||0),0);rebuildSchedule();savePlan()});
document.addEventListener("change",e=>{const t=e.target,d=t.dataset;if(d.participantName!==undefined)plan.participants[d.participantName].name=t.value;if(d.participantSaved!==undefined)plan.participants[d.participantSaved].saved=Number(t.value)||0;if(d.budgetCategory!==undefined)plan.budget[d.budgetCategory].category=t.value;if(d.budgetItem!==undefined)plan.budget[d.budgetItem].item=t.value;if(d.budgetEstimated!==undefined){plan.budget[d.budgetEstimated].estimated=Number(t.value)||0;plan.goal=plan.budget.reduce((sum,item)=>sum+(Number(item.estimated)||0),0);rebuildSchedule()}if(d.budgetReal!==undefined)plan.budget[d.budgetReal].real=Number(t.value)||0;if(d.budgetStatus!==undefined)plan.budget[d.budgetStatus].status=t.value;if(d.scheduleMonth!==undefined)plan.schedule[d.scheduleMonth].month=t.value;if(d.scheduleAmount!==undefined)plan.schedule[d.scheduleAmount].amount=Number(t.value)||0;if(d.scheduleContributed!==undefined){plan.schedule[d.scheduleContributed].contributed=Number(t.value)||0;plan.saved=plan.schedule.reduce((sum,row)=>sum+(Number(row.contributed)||0),0)}if(d.contributionAchieved!==undefined)plan.schedule[d.contributionAchieved].contributionAchieved=t.checked;if(d.goalAchieved!==undefined)plan.schedule[d.goalAchieved].goalAchieved=t.checked;savePlan()});
document.addEventListener("click",e=>{if(e.target.dataset.removeParticipant!==undefined){plan.participants.splice(Number(e.target.dataset.removeParticipant),1);savePlan()}if(e.target.dataset.removeBudget!==undefined){plan.budget.splice(Number(e.target.dataset.removeBudget),1);plan.goal=plan.budget.reduce((s,x)=>s+(Number(x.estimated)||0),0);rebuildSchedule();savePlan()}});
document.getElementById("resetButton").addEventListener("click",()=>{if(confirm("¿Restablecer el ejemplo original?")){plan=structuredClone(defaultPlan);savePlan()}});
document.getElementById("newPlanButton").addEventListener("click",()=>{const id=crypto.randomUUID();plan={...structuredClone(defaultPlan),name:"Nuevo plan",goal:0,saved:0,participants:[{name:"Participante 1",saved:0}],budget:[],schedule:[],emergency:{goal:0,saved:0,used:0}};activePlanId=id;plans.push({...plan,id});savePlan()});
document.getElementById("planSelect").addEventListener("change",event=>{activePlanId=event.target.value;plan=plans.find(item=>item.id===activePlanId);localStorage.setItem("activeSavingsPlanId",activePlanId);document.getElementById("reminderNotice").hidden=true;render();checkReminders();refreshSharedPlan()});
["reminderMonthly","reminderGoal","reminderReview"].forEach(id=>document.getElementById(id).addEventListener("change",event=>{const key={reminderMonthly:"monthly",reminderGoal:"goal",reminderReview:"review"}[id];reminderSettings()[key]=event.target.checked;savePlan()}));
document.getElementById("reminderDay").addEventListener("change",event=>{reminderSettings().day=Math.min(31,Math.max(1,Number(event.target.value)||30));savePlan()});
document.getElementById("reminderTime").addEventListener("change",event=>{reminderSettings().time=event.target.value||"09:00";savePlan()});
document.getElementById("testReminder").addEventListener("click",()=>showReminder("Este es un aviso de prueba. Tus recordatorios aparecerán en la app en el día y hora que elegiste."));
document.getElementById("dismissReminder").addEventListener("click",()=>{document.getElementById("reminderNotice").hidden=true});
setInterval(checkReminders,60_000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){checkReminders();refreshSharedPlan()}});
document.getElementById("printButton").addEventListener("click",()=>window.print());document.getElementById("openAiButton").addEventListener("click",()=>document.getElementById("aiDialog").showModal());
document.getElementById("themeButton").addEventListener("click",()=>{const theme=document.body.dataset.theme==="dark"?"light":"dark";localStorage.setItem("savingsTheme",theme);document.body.dataset.theme=theme;document.getElementById("themeButton").textContent=theme==="dark"?"Modo claro":"Modo oscuro";document.getElementById("themeButton").setAttribute("aria-pressed",theme==="dark")});
async function createCloudShare(){
 const response=await fetch(new URL("./api/shared-plans",location.href),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({plan})});
 const result=await response.json();if(!response.ok)throw new Error(result.error||"No se pudo crear el enlace compartido.");
 const oldId=activePlanId,index=plans.findIndex(item=>item.id===oldId);
 activePlanId=result.id;plan={...plan,id:activePlanId};sharedLinks[activePlanId]={token:result.token,version:result.version,syncedPlan:structuredClone(plan)};
 if(index<0)plans.push(plan);else plans[index]=plan;
 localStorage.setItem("savingsSharedLinks",JSON.stringify(sharedLinks));persistPlans();render();
 return `#share=${result.id}.${result.token}`
}
document.getElementById("inviteButton").addEventListener("click",async()=>{
 const dialog=document.getElementById("inviteDialog"),field=document.getElementById("inviteLink"),status=document.getElementById("inviteAvailability"),copy=document.getElementById("copyInviteButton"),revoke=document.getElementById("revokeInviteButton");
 dialog.showModal();field.value="";copy.disabled=true;
 revoke.hidden=!sharedLinks[activePlanId];
 if(location.protocol==="file:"){status.textContent="Abre la aplicación desde su dirección publicada para crear un enlace compartido.";return}
 status.textContent="Preparando enlace privado…";
 try{
  const link=sharedLinks[activePlanId];
  const hash=link?`#share=${activePlanId}.${link.token}`:await createCloudShare();
  field.value=`${location.href.split("#")[0]}${hash}`;copy.disabled=false;
  status.textContent="El plan se sincroniza entre dispositivos. Los cambios suelen aparecer en unos segundos.";
 }catch(error){status.textContent=error.message;showToast(error.message)}
});
document.getElementById("revokeInviteButton").addEventListener("click",async()=>{
 if(!confirm("¿Desactivar este enlace? Las demás personas perderán acceso al plan compartido; tu copia local se conservará."))return;
 const link=sharedLinks[activePlanId];if(!link)return;
 try{
  const response=await fetch(sharedPlanUrl(activePlanId),{method:"DELETE",headers:{Authorization:`Bearer ${link.token}`}});
  const result=response.status===204?{}:await response.json();if(!response.ok)throw new Error(result.error||"No se pudo desactivar el enlace.");
  delete sharedLinks[activePlanId];localStorage.setItem("savingsSharedLinks",JSON.stringify(sharedLinks));cloudSyncConflicts.delete(activePlanId);
  document.getElementById("inviteLink").value="";document.getElementById("copyInviteButton").disabled=true;document.getElementById("revokeInviteButton").hidden=true;
  document.getElementById("inviteAvailability").textContent="Enlace desactivado; la copia de este dispositivo sigue disponible.";
  render();showToast("Enlace desactivado");
 }catch(error){showToast(error.message)}
});
document.getElementById("copyInviteButton").addEventListener("click",async()=>{const field=document.getElementById("inviteLink");try{await navigator.clipboard.writeText(field.value);showToast("Enlace copiado")}catch{field.select();if(document.execCommand("copy"))showToast("Enlace copiado");else showToast("No se pudo copiar. Selecciona y copia el enlace.")}});
document.getElementById("inviteForm").addEventListener("submit",e=>{if(e.submitter?.value==="cancel"){document.getElementById("inviteDialog").close()}});
document.getElementById("aiForm").addEventListener("submit",async e=>{e.preventDefault();if(e.submitter?.value==="cancel"){document.getElementById("aiDialog").close();return}const b=document.getElementById("generateButton");b.disabled=true;b.textContent="Generando...";try{const r=await fetch(new URL("./api/generate",location.href),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:document.getElementById("aiModel").value,apiKey:document.getElementById("aiKey").value,prompt:`${document.getElementById("aiPrompt").value}

Devuelve exclusivamente JSON con claves: name, goalDate(YYYY-MM), location, currency, goal, saved, months, participants(nombre/saved), budget(categoria/item/estimated/real/status), schedule(month/amount/contributed/note), emergency(goal/saved/used). La suma de estimated debe ser igual a goal. Genera schedule para todos los meses del plan.`})});let result;try{result=await r.json()}catch{throw new Error("El servidor de IA no está disponible. GitHub Pages requiere un backend aparte para esta función.")}if(!r.ok)throw new Error(result.error||"No se pudo generar");if(!result.plan||typeof result.plan.goal!=="number"||!Array.isArray(result.plan.budget))throw new Error("El resultado no tiene el formato esperado");plan={...structuredClone(defaultPlan),...result.plan};savePlan();document.getElementById("aiDialog").close();showToast("Plan generado y listo para editar")}catch(err){showToast(err.message)}finally{b.disabled=false;b.textContent="Generar plan"}});
function showToast(message){const t=document.getElementById("toast");t.textContent=message;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3500)}
async function initializeApp(){
 if(sharedInvite){
  try{
   const result=await getSharedPlan(sharedInvite.id,sharedInvite.token);
   activePlanId=sharedInvite.id;sharedLinks[activePlanId]={token:sharedInvite.token,version:result.version,syncedPlan:{...result.plan,id:activePlanId}};
   plan={...result.plan,id:activePlanId};
   const index=plans.findIndex(item=>item.id===activePlanId);if(index<0)plans.push(plan);else plans[index]=plan;
   localStorage.setItem("savingsSharedLinks",JSON.stringify(sharedLinks));history.replaceState(null,"",location.pathname+location.search);persistPlans();
  }catch(error){plan=plans.find(item=>item.id===activePlanId)||plans[0];activePlanId=plan.id;showToast(error.message)}
 }
 reminderSettings(plan);render();checkReminders();
 if(!sharedInvite&&sharedLinks[activePlanId])refreshSharedPlan();
}
initializeApp();
setInterval(refreshSharedPlan,5000);
if("serviceWorker"in navigator&&/^https?:$/.test(location.protocol)){
 navigator.serviceWorker.register("./sw.js").catch(error=>console.error("No se pudo activar el modo sin conexión de MiMeta.",error));
}
