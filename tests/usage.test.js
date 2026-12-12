// Запуск из корня репозитория: cjs tests/usage.test.js claude-ring@mrboot
imports.searchPath.unshift(ARGV[0]);
const U=imports.usage; let fails=0;
const eq=(n,a,b)=>{a=JSON.stringify(a);b=JSON.stringify(b);if(a!==b){fails++;print("FAIL",n,a,"!=",b);}else print("ok",n)};
const T=(...a)=>new Date(...a).getTime(); const now=T(2026,11,12,4,56);
const J=r=>JSON.stringify({is_error:false,result:r});
eq("real",U.parseUsage(J("x\n\nCurrent session: 2% used · 6m of 5h · resets Dec 12, 9:49am (Europe/Kyiv)\nCurrent week (all models): 22% used · day 7 of 7 · resets Dec 12, 6:59pm (Europe/Kyiv)\n"),now),{session:{left:98,reset:T(2026,11,12,9,49)},week:{left:78,reset:T(2026,11,12,18,59)}});
eq("no reset",U.parseUsage(J("Current session: 0% used"),now),{session:{left:100,reset:null},week:null});
eq("7pm",U.parseReset("Dec 12, 7pm (Europe/Kyiv)",now),T(2026,11,12,19));
eq("12am",U.parseReset("Dec 13, 12am",now),T(2026,11,13,0));
eq("time only",U.parseReset("3am",now),T(2026,11,13,3));
eq("new year",U.parseReset("Jan 2, 9am",T(2026,11,30)),T(2027,0,2,9));
eq("garbage",U.parseUsage("oops",now),null);
eq("error",U.parseUsage(JSON.stringify({is_error:true,result:"Current session: 2% used"}),now),null);
eq("no limits",U.parseUsage(J("Not logged in"),now),null);
eq("fmt",[U.formatLeft(293*60000),U.formatLeft(45*60000),U.formatLeft(50*3600000),U.formatLeft(-5)],["4ч 53м","45м","2д 2ч","0м"]);
print(fails ? "FAILED" : "ALL OK");
if (fails) imports.system.exit(1);
