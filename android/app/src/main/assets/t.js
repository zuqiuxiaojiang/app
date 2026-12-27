global.window={};require('./app-src/android/app/src/main/assets/www/js/core.js');
const C=window.Core;
const m=C.blankMonth(2026,12);
const d=[['甲',[['12-01','正常',240,70,260,24000,1],['12-02','正常',228,69,258,23490,1],['12-03','正常',228,69,254,22984,1],['12-04','检维修','','','','','']]],
        ['乙',[['12-01','正常',235,71,300,25000,1]]],['丙',[['12-01','正常',245,72,280,24500,2]]],['丁',[['12-01','正常',230,70,265,23800,1]]]];
d.forEach(([t,rs])=>rs.forEach(r=>m.teams[t].push({id:Math.random()+'',date:r[0],range:r[1],steam:r[2],syrup:r[3],water:r[4],elec:r[5],moist:r[6],note:''})));
const rk=C.computeRanks(m,C.DEFAULT_STANDARD);
['甲','乙','丙','丁'].forEach(t=>{const r=rk[t].sum;console.log(t,'汽÷糖',r.ratio,'水/班',r.avgWater,'电/班',r.avgElec,'工艺',r.craft,'排名',rk[t].rankSteam,rk[t].rankWater,rk[t].rankElec,'积分',rk[t].score,'总',rk[t].rankTotal);});
console.log('检维修记录',JSON.stringify(C.repairList(m)));
console.log('水分图标',C.moistIcon(1),C.moistIcon(2),C.moistIcon(3),C.moistIcon(''));
