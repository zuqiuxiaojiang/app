// 复刻算法验证：对照 Excel 给出的结果
const data={
甲:{steam:[231,227,238],syrup:[93,91,93],water:[88.7,86.7,83.6],elec:[7487,8010,7977],moist:['2','','2','2']},
乙:{steam:[232,234,226,225,235],syrup:[94,92,91,90,91],water:[89.8,89.1,91.6,89.1,82.2],elec:[8691,8788,8651,8262],moist:['2','2','2','2','']},
丙:{steam:[232,231,234,228,233],syrup:[93,91,90,91,91],water:[85.6,89,89.1,84.1,86.8],elec:[8254,8174,8267,8010,8311],moist:['2','2','2','2','']},
丁:{steam:[223,227,228,224],syrup:[93,92,93,95],water:[88,89.5,85.3,82.5],elec:[8114,8354,8316,8278],moist:['2','2','2','2']}
};
const sum=a=>a.reduce((x,y)=>x+y,0);
const teams=['甲','乙','丙','丁'];
const st={},avg={};
teams.forEach(t=>{const d=data[t];
 st[t]={steam:sum(d.steam),syrup:sum(d.syrup),water:sum(d.water),elec:sum(d.elec),
  deduct:d.moist.filter(v=>v!=='').reduce((a,v)=>a+(v==='<2'?-5:v==='>2'?-10:0),0)};
 avg[t]={ratio:st[t].steam/st[t].syrup,water:st[t].water/d.water.length,elec:st[t].elec/d.elec.length,
  craft:40*(1-d.moist.filter(v=>v==='<2').length/d.moist.length-d.moist.filter(v=>v==='>2').length/d.moist.length)};
});
const rank=(key,asc=true)=>{const arr=teams.map(t=>avg[t][key]);
 return teams.map(t=>arr.filter(v=>asc? v<=avg[t][key] : v>=avg[t][key]).length);};
const rS=rank('ratio'),rW=rank('water'),rE=rank('elec');
teams.forEach((t,i)=>{
 console.log(t,'蒸汽',st[t].steam,'糖浆',st[t].syrup,'水',st[t].water.toFixed(1),'电',st[t].elec,
 '| 比',avg[t].ratio.toFixed(6),'水均',avg[t].water.toFixed(4),'电均',avg[t].elec.toFixed(2),'工艺',avg[t].craft.toFixed(2),
 '| 排名 汽',rS[i],'水',rW[i],'电',rE[i],'积分',rS[i]+rW[i]+rE[i]);
});
console.log('Excel期望: 甲 696/277/259/23474 比2.512635 水86.333 电7824.667 积分5');
console.log('Excel期望: 乙 1152/458/441.8/34392 比2.515284 水88.36 电8598 积分11');
console.log('Excel期望: 丙 1158/456/434.6/41016 比2.539474 水86.92 电8203.2 积分9');
console.log('Excel期望: 丁 902/373/345.3/33062 比2.418231 水86.325 电8265.5 积分5');
