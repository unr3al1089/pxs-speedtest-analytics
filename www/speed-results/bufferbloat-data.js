/* Pure historical bufferbloat analysis; no network or DOM side effects. */
(function(root){
    'use strict';
    const phases = ['concurrent','download','upload'];
    const metrics = ['avg_ms','median_ms','p90_ms'];
    const hosts = ['primary_host','secondary_host','tertiary_host'];
    const number = value => value == null || String(value).trim()==='' || !Number.isFinite(Number(value)) ? null : Number(value);
    const state = value => ['on','off'].includes(value) ? value : 'unknown';
    function delta(idle,loaded,key){
        const a=number(idle[key]), b=number(loaded[key]);
        return a===null || b===null || a<0 || b<0 ? null : b-a;
    }
    function analyze(rows){
        const runs=new Map(), seen=new Set(), pairs=[];
        for(const row of rows){
            if(!row.run_id || row.status!=='ok' || !/^iperf3:/i.test(row.server||'') || number(row.epoch)===null)continue;
            const key=JSON.stringify([row.run_id,row.epoch,row.phase]);
            if(seen.has(key))continue;
            seen.add(key);
            if(!runs.has(row.run_id))runs.set(row.run_id,[]);
            runs.get(row.run_id).push(row);
        }
        let unpaired=0;
        for(const run of runs.values()){
            const baselines=run.filter(r=>r.phase==='idle');
            for(const loaded of run.filter(r=>phases.includes(r.phase))){
                const idle=baselines.length===1 && Number(baselines[0].epoch)<=Number(loaded.epoch)?baselines[0]:null;
                if(!idle){unpaired++;continue;}
                hosts.forEach((host,i)=>{
                    if(!loaded[host] || loaded[host]!==idle[host])return;
                    const prefix='p'+(i+1)+'_';
                    const a=number(idle[prefix+'samples']), b=number(loaded[prefix+'samples']);
                    const values=Object.fromEntries(metrics.map(m=>[m,a!==null&&a>0&&b!==null&&b>0?delta(idle,loaded,prefix+m):null]));
                    pairs.push({run_id:loaded.run_id,epoch:Number(loaded.epoch),phase:loaded.phase,target:loaded[host],slot:i+1,
                        qos:loaded.qos_state||'unknown',autorate:state(loaded.autorate_state),server:loaded.server,
                        values,idleLoss:number(idle[prefix+'loss_pct']),loadedLoss:number(loaded[prefix+'loss_pct'])});
                });
            }
        }
        return {pairs:pairs.sort((a,b)=>a.epoch-b.epoch),unpaired};
    }
    function summarize(pairs,metric){
        const values=pairs.map(p=>p.values[metric]).filter(Number.isFinite);
        return {count:values.length,mean:values.length?values.reduce((a,b)=>a+b,0)/values.length:null};
    }
    root.PxsBufferbloat={analyze,summarize,metrics};
})(globalThis);
