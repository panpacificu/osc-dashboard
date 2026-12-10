/* OSC v1.7.0 — pure, testable report analytics. Missing timestamps are excluded. */
window.OSC_REPORT=(()=>{'use strict';
 const {date,hours,days}=OSC;
 const avg=xs=>{const nums=xs.filter(x=>Number.isFinite(x)&&x>=0);return nums.length?nums.reduce((a,b)=>a+b,0)/nums.length:null};
 const pct=(n,d)=>d?`${(100*n/d).toFixed(1)}%`:'—';
 const estimated=r=>/estimated/i.test(String(r['Completion Time Source']||''));
 const value=(r,k)=>String(r[k]??'').trim();
 const isArchived=r=>r.isArchived===true||/^(yes|true|archived|hidden)$/i.test(String(r.Archived||''));
 const isCompleted=r=>r.isCompleted===true||/completed/i.test(value(r,'Status'))||/closed/i.test(value(r,'Ticket'));
 const group=(rows,fn)=>{const counts=new Map();rows.forEach(r=>{let keys=fn(r);if(!Array.isArray(keys))keys=[keys];new Set(keys.map(s=>String(s||'').trim()).filter(Boolean)).forEach(k=>counts.set(k,(counts.get(k)||0)+1))});return Array.from(counts,([label,count])=>({label,count})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label))};
 const sdgNumbers=s=>[...new Set((String(s||'').match(/SDG\s*0?(?:1[0-7]|[1-9])\b/gi)||[]).map(x=>Number((x.match(/\d+/)||[])[0])).filter(x=>x>0&&x<=17))];
 const parseMulti=s=>String(s||'').split(/\s*[,;|\n]+\s*/).map(x=>x.trim()).filter(Boolean);
 const daysUntil=(dateNeeded,done)=>{const d=date(dateNeeded),end=date(done);if(!d||!end)return null;return Math.round((Date.UTC(end.getFullYear(),end.getMonth(),end.getDate())-Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()))/864e5)};
 function compute(rows,settings={}){const active=settings.includeArchived?rows:rows.filter(r=>!isArchived(r)),completed=active.filter(isCompleted),unassigned=active.filter(r=>!isCompleted(r)&&r.isUnassigned);
 const exactTurnaround=completed.filter(r=>!estimated(r)).map(r=>hours(r.Timestamp,r['Completed At'])).filter(x=>x!==null);
 const estimatedTurnaround=completed.filter(estimated).map(r=>hours(r.Timestamp,r['Completed At'])).filter(x=>x!==null);
 const receivedLag=active.map(r=>hours(r.Timestamp,r['Received At'])).filter(x=>x!==null),assignLag=active.map(r=>hours(r.Timestamp,r['First Assigned At'])).filter(x=>x!==null),turnaround=completed.map(r=>hours(r.Timestamp,r['Completed At'])).filter(x=>x!==null),processing=completed.map(r=>hours(r['Received At'],r['Completed At'])).filter(x=>x!==null),eventSpan=active.map(r=>days(r['Start Date'],r['End Date'])).filter(x=>x!==null),eventHours=active.filter(r=>r['Start Date']&&r['End Date']&&r['Start Time']&&r['End Time']).map(r=>hours(r['Start Date']+' '+r['Start Time'],r['End Date']+' '+r['End Time'])).filter(x=>x!==null),age=active.filter(r=>!isCompleted(r)).map(r=>hours(r.Timestamp,new Date())).filter(x=>x!==null);
 let onTime=0,knownTime=0,late=0;completed.forEach(r=>{const delta=daysUntil(r['Date Needed'],r['Completed At']||r['Completion Date']);if(delta!==null){knownTime++;if(delta<=0)onTime++;else late++}});
 const open=active.filter(r=>r.isOpen&&!isCompleted(r)).length,overdue=active.filter(r=>!isCompleted(r)&&r.isOverdue).length,review=active.filter(r=>!isCompleted(r)&&/review|revision/i.test(value(r,'Status'))).length;
 const completedStaff=group(completed,r=>r.Assigned||'Unassigned');
 const completedOffice=group(completed,r=>r.Office||'Unknown office');
 const completedMonth=group(completed,r=>{const d=date(r['Completed At']||r['Completion Date']);return d?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`:'Unknown date'}).sort((a,b)=>a.label.localeCompare(b.label));
 const monthly=group(active,r=>{const d=date(r.Timestamp);return d?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`:'Unknown date'}).sort((a,b)=>a.label.localeCompare(b.label));
 return {total:active.length,all:rows.length,completed:completed.length,open,unassigned:unassigned.length,overdue,review,archived:rows.filter(isArchived).length,
  receivedLag:avg(receivedLag),receivedSamples:receivedLag.length,assignedLag:avg(assignLag),assignedSamples:assignLag.length,
  turnaround:avg(turnaround),turnaroundSamples:turnaround.length,actualTurnaround:avg(exactTurnaround),actualSamples:exactTurnaround.length,estimatedTurnaround:avg(estimatedTurnaround),estimatedSamples:estimatedTurnaround.length,processing:avg(processing),processingSamples:processing.length,
  eventDays:avg(eventSpan),eventSamples:eventSpan.length,eventHours:avg(eventHours),eventHoursSamples:eventHours.length,
  age:avg(age),ageSamples:age.length,onTime,knownTime,late,onTimeRate:knownTime?100*onTime/knownTime:null,
  counts:{status:group(active,r=>r.Status||r.Ticket||'Not specified'),staff:group(active,r=>r.Assigned||'Unassigned'),staffCompleted:completedStaff,office:group(active,r=>r.Office||'Unknown office'),officeCompleted:completedOffice,completedMonths:completedMonth,types:group(active,r=>r['Request Type']||'Unspecified'),outputs:group(active,r=>parseMulti(r.Request)||[]),sdgs:group(active,r=>sdgNumbers(r.SDG).map(n=>'SDG '+n)),values:group(active,r=>parseMulti(r['Core Value'])),months:monthly},
  missing:{estimated:completed.filter(estimated).length, recordedOrUnknown:completed.filter(r=>r['Completed At']&&!estimated(r)).length,notReceived:active.filter(r=>!r['Received At']).length,notCompleted:completed.filter(r=>!r['Completed At']).length,missingEventDate:active.filter(r=>!r['Start Date']||!r['End Date']).length,missingNeededDate:active.filter(r=>!r['Date Needed']).length},
  rows:active
 };
 }
 function filter(rows,options){const f=options||{};const from=f.from?date(f.from):null,to=f.to?date(f.to+'T23:59:59'):null;
 return rows.filter(r=>{if(!f.archived&&isArchived(r))return false;if(f.status&&value(r,'Status')!==f.status)return false;if(f.assigned&&value(r,'Assigned')!==f.assigned)return false;if(f.office&&value(r,'Office')!==f.office)return false;if(f.type&&value(r,'Request Type')!==f.type)return false;const v= f.dateField==='needed'?r['Date Needed']:f.dateField==='completed'?(r['Completed At']||r['Completion Date']):r.Timestamp;const when=date(v);if((from||to)&&!when)return false;if(from&&when<from)return false;if(to&&when>to)return false;return true});
 }
 function bars(items,max=8){const top=items.slice(0,max),mx=Math.max(1,...top.map(x=>x.count));const esc=OSC.esc;return top.length?top.map(x=>`<div class="oh-bar-line"><span class="oh-bar-label" title="${esc(x.label)}">${esc(x.label)}</span><span class="oh-bar-track"><span class="oh-bar-fill" style="width:${(x.count/mx*100).toFixed(1)}%;display:block"></span></span><strong>${x.count}</strong></div>`).join(''):'<p class="oh-legend">No records in this category.</p>'}
 return{compute,filter,group,bars,avg,pct};
})();
