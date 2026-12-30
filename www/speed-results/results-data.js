/* Shared, local-only measurement reader for both dashboards and report pages. */
(function(root){
    'use strict';
    const state = value => ['on','off'].includes(String(value).toLowerCase()) ? String(value).toLowerCase() : 'unknown';
    const label = value => state(value) === 'unknown' ? 'Unknown' : state(value).toUpperCase();
    const isIperf = row => /^iperf3:/i.test(row.server || '');
    const key = row => JSON.stringify([row.run_id,row.epoch,row.phase]);
    const asString = v => v == null ? '' : String(v);
    function parseCSV(text){
        const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(Boolean);
        const headers=(lines.shift()||'').split(',');
        if(!headers.includes('epoch') || !headers.includes('server')) throw Error('Invalid CSV header');
        return lines.map((line,i)=>{
            const cells=line.split(',');
            return {...Object.fromEntries(headers.map((h,j)=>[h,cells[j]??''])),__row:i};
        });
    }
    function parseJSONL(text){
        return text.replace(/^\uFEFF/,'').split(/\r?\n/).flatMap((line,i)=>{
            if(!line.trim())return [];
            try{
                const data=JSON.parse(line);
                if(!data || typeof data!=='object' || Array.isArray(data))return [];
                const row={};
                for(const [k,v] of Object.entries(data))if(v===null||typeof v!=='object')row[k]=asString(v);
                for(const [i,name] of ['primary','secondary','tertiary'].entries()){
                    for(const [k,v] of Object.entries(data[name]||{}))row['p'+(i+1)+'_'+k]=asString(v);
                }
                row.__row=i;
                return [row];
            }catch(e){return [];} // A partial appended line is not a measurement.
        });
    }
    function combine(csv,jsonl){
        const seen=new Map(), out=[];
        for(const r of csv){
            const row={...r,autorate_state:state(r.autorate_state)};
            if(row.run_id)seen.set(key(row),row);
            out.push(row);
        }
        for(const r of jsonl){
            const old=r.run_id&&seen.get(key(r));
            if(old){
                if(old.autorate_state==='unknown')old.autorate_state=state(r.autorate_state);
            }else{
                const row={...r,__row:csv.length+r.__row,autorate_state:state(r.autorate_state)};
                if(row.run_id)seen.set(key(row),row);
                out.push(row);
            }
        }
        return out.filter(r=>r.epoch!=='' && r.epoch!=null && Number.isFinite(Number(r.epoch)) && isIperf(r));
    }
    async function read(path,parser){
        try{
            const response=await fetch(path+'?v='+Date.now(),{cache:'no-store'});
            if(!response.ok)return null;
            return parser(await response.text());
        }catch(e){return null;}
    }
    async function load(){
        const [csv,jsonl]=await Promise.all([read('./data/history.csv',parseCSV),read('./data/history.jsonl',parseJSONL)]);
        if(csv===null&&jsonl===null)throw Error('No readable measurement history');
        return combine(csv||[],jsonl||[]);
    }
    function resolveState(row,side){
        const stored=state(row?.autorate_state);
        if(stored!=='unknown')return stored;
        const supplemental=state(side?.autorate_state);
        if(supplemental!=='unknown')return supplemental;
        return side?.autorate && typeof side.autorate==='object' ? 'on' : 'unknown';
    }
    function comparison(rows,target){
        const mean=(rows,key)=>{
            const values=rows.map(r=>r[key]==null||r[key]===''?NaN:Number(r[key])).filter(Number.isFinite);
            return values.length ? values.reduce((s,v)=>s+v,0)/values.length : null;
        };
        const loaded=rows.filter(r=>r.phase!=='idle'&&r.status==='ok');
        return ['on','off','unknown'].map(s=>{
            const group=loaded.filter(r=>state(r.autorate_state)===s);
            return {state:s,count:group.length,median:mean(group,target+'_median_ms'),p90:mean(group,target+'_p90_ms'),dl:mean(group,'download_mbps'),ul:mean(group,'upload_mbps')};
        });
    }
    function stateBadge(cell,value){
        const normalized=state(value);
        const badge=document.createElement('span');
        badge.className='pill '+normalized;
        badge.textContent=label(normalized);
        cell.replaceChildren(badge);
        return cell;
    }
    function renderComparison(body,rows,target){
        body.replaceChildren();
        for(const r of comparison(rows,target)){
            const tr=document.createElement('tr');
            [label(r.state),r.count,r.median,r.p90,r.dl,r.ul].forEach((v,i)=>{
                const td=document.createElement('td');
                td.textContent=i<2?String(v):v===null?'—':v.toFixed(2);
                if(i===0)stateBadge(td,r.state);
                tr.append(td);
            });
            body.append(tr);
        }
    }
    function targetSlots(rows){
        return ['primary','secondary','tertiary'].map((slot,i)=>{
            const hosts=[...new Set(rows.map(r=>r[slot+'_host']).filter(Boolean))];
            const fallback=['8.8.8.8','1.1.1.1','9.9.9.9'][i];
            const label=!rows.length ? fallback+' (default)' :
                hosts.length>1 ? 'Multiple targets' : hosts[0] || 'Unknown';
            return {hosts,label};
        });
    }
    root.PxsResults={targetSlots,state,label,isIperf,parseCSV,parseJSONL,combine,load,resolveState,comparison,renderComparison,stateBadge};
})(typeof globalThis!=='undefined'?globalThis:window);
