(function(){
    'use strict';
    const $=id=>document.getElementById(id);
    const metrics=PxsBufferbloat.metrics, colors=['#42d4f4','#ad91ff','#ffb76b'];
    const fmt=v=>v===null?'—':(v>0?'+':'')+v.toFixed(2)+' ms';
    const loss=v=>v===null?'—':v.toFixed(1)+'%';
    const svg=(tag,attrs,text)=>{
        const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
        for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
        if(text!==undefined)node.textContent=text;
        return node;
    };
    const query=new URLSearchParams(location.search), run=query.get('run');
    if(query.get('embed')==='1'){
        document.body.classList.add('embedded');
        if(window.parent!==window && typeof ResizeObserver!=='undefined'){
            new ResizeObserver(()=>window.parent.postMessage({type:'pxs-buffer-height',height:document.querySelector('main').getBoundingClientRect().height},location.origin)).observe(document.querySelector('main'));
        }
    }
    let data, filtered=[], page=0;
    const size=50;
    function options(id,values){
        const unique=[...new Set(values)];
        for(const v of id==='target'?unique:unique.sort()){
            const option=document.createElement('option');option.value=v;option.textContent=v;$(id).append(option);
        }
    }
    function row(body,values){
        const tr=document.createElement('tr');
        for(const value of values){const td=document.createElement('td');td.textContent=value;tr.append(td);}
        body.append(tr);return tr;
    }
    function plot(){
        const chart=$('chart');chart.replaceChildren();
        const values=filtered.flatMap(p=>metrics.map(m=>p.values[m])).filter(Number.isFinite);
        if(!values.length){chart.append(svg('text',{x:500,y:150,'text-anchor':'middle'},'No available paired RTT values'));return;}
        let lo=0,hi=0;
        for(const v of values){lo=Math.min(lo,v);hi=Math.max(hi,v);}
        if(lo===hi){lo=-1;hi=1;}
        const first=filtered[0].epoch,last=filtered[filtered.length-1].epoch;
        const x=t=>first===last?520:70+(t-first)/(last-first)*900;
        const y=v=>20+(hi-v)/(hi-lo)*235;
        for(let i=0;i<=5;i++){
            const v=lo+(hi-lo)*i/5;
            chart.append(svg('line',{x1:70,x2:970,y1:y(v),y2:y(v),stroke:'#293a53'}),svg('text',{x:62,y:y(v)+4,'text-anchor':'end'},v.toFixed(1)));
        }
        chart.append(svg('line',{x1:70,x2:970,y1:y(0),y2:y(0),stroke:'#91a7c1','stroke-dasharray':'5 4'}));
        chart.append(svg('text',{x:70,y:285},new Date(first*1000).toLocaleDateString()),svg('text',{x:970,y:285,'text-anchor':'end'},new Date(last*1000).toLocaleDateString()));
        // Keep phase observations distinct rather than connecting mixed load modes.
        metrics.forEach((m,i)=>{
            const points=filtered.filter(p=>Number.isFinite(p.values[m]));
            const path=points.map(p=>'M'+x(p.epoch).toFixed(2)+','+y(p.values[m]).toFixed(2)+'h0.01').join(' ');
            chart.append(svg('path',{d:path,stroke:colors[i],'stroke-width':5,'stroke-linecap':'round',fill:'none'}));
        });
    }
    function renderPage(){
        const body=$('rows');body.replaceChildren();
        const ordered=filtered.slice().reverse(), pages=Math.max(1,Math.ceil(ordered.length/size));
        page=Math.min(page,pages-1);
        for(const p of ordered.slice(page*size,(page+1)*size)){
            const tr=row(body,[new Date(p.epoch*1000).toLocaleString(),p.phase,p.qos,p.autorate,p.server,...metrics.map(m=>fmt(p.values[m])),loss(p.idleLoss),loss(p.loadedLoss)]);
            const td=document.createElement('td'),a=document.createElement('a');
            a.href='./detail.html?'+new URLSearchParams({run:p.run_id,phase:p.phase,epoch:String(p.epoch)});
            a.textContent='Details';if(query.get('embed')==='1')a.target='_parent';td.append(a);tr.append(td);
        }
        $('page').textContent=(page+1)+' / '+pages;$('prev').disabled=page===0;$('next').disabled=page+1>=pages;
    }
    function render(){
        const from=$('from').value,through=$('through').value;
        const date=t=>{const d=new Date(t*1000);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
        filtered=data.pairs.filter(p=>p.target===$('target').value&&(!$('phase').value||p.phase===$('phase').value)&&(!$('qos').value||p.qos===$('qos').value)&&(!$('autorate').value||p.autorate===$('autorate').value)&&(!from||date(p.epoch)>=from)&&(!through||date(p.epoch)<=through));
        if(!data.pairs.some(p=>p.target===$('target').value)){
            $('status').textContent='No matching baseline for this target. Run a test with idle latency enabled and the same targets in both phases.';
        }else $('status').textContent=filtered.length+' paired target observations in selection. '+(run===null?data.unpaired+' historical loaded phases are excluded because no unique preceding baseline is available.':'Only measurements belonging to the selected run are shown.');
        metrics.forEach((m,i)=>{const s=PxsBufferbloat.summarize(filtered,m);$('metric'+i).textContent=fmt(s.mean);$('count'+i).textContent='Mean of '+s.count+' available phase deltas';});
        $('paired').textContent=String(filtered.length);
        $('summary').replaceChildren();
        for(const state of ['on','off','unknown']){
            row($('summary'),[state,...metrics.map(m=>{const s=PxsBufferbloat.summarize(filtered.filter(p=>p.autorate===state),m);return fmt(s.mean)+' / '+s.count;})]);
        }
        page=0;plot();renderPage();
    }
    async function init(){
        try{
            const rows=(await PxsResults.load()).filter(r=>run===null||r.run_id===run);
            data=PxsBufferbloat.analyze(rows);
            $('scope').textContent=run===null?'Historical measurements':'Selected run: '+run;
            const targets=PxsResults.targetSlots(rows).flatMap(slot=>slot.hosts);
            options('target',targets);
            if(data.pairs.length)$('target').value=data.pairs[0].target;
            if(!targets.length){
                $('target').append(new Option('No recorded targets',''));
                $('target').disabled=true;
            }
            options('qos',data.pairs.map(p=>p.qos));
            ['Mean RTT Δ','Median RTT Δ','P90 RTT Δ'].forEach((label,i)=>{const span=document.createElement('span'),dot=document.createElement('i');dot.style.background=colors[i];span.append(dot,document.createTextNode(label));$('legend').append(span);});
            for(const id of ['target','phase','qos','autorate','from','through'])$(id).addEventListener('change',render);
            $('prev').addEventListener('click',()=>{page--;renderPage();});$('next').addEventListener('click',()=>{page++;renderPage();});
            render();
        }catch(error){$('status').textContent='Unable to load measurement history: '+error.message;}
    }
    init();
})();
