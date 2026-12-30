/* Autorate detail charts: actual elapsed timestamps, not the control-loop cadence. */
(function(root){
    'use strict';
    const metrics=[
        ['shaping_ul_mbps','Upload shaping','Mbps'],
        ['shaping_dl_mbps','Download shaping','Mbps'],
        ['achieved_ul_mbps','Achieved upload','Mbps'],
        ['achieved_dl_mbps','Achieved download','Mbps'],
        ['latency_ms','Current latency','ms'],
        ['baseline_ms','Baseline latency','ms'],
        ['ul_load_pct','Upload load','%'],
        ['dl_load_pct','Download load','%'],
        ['latency_delta_ms','Latency delta','ms']
    ];
    const statistics=['min','p10','median','avg','p90','max'];
    const finite=v=>v!==null&&v!==''&&v!==undefined&&Number.isFinite(Number(v))?Number(v):null;
    const fmt=(v,d=2)=>finite(v)===null?'—':Number(v).toFixed(d);
    const definitions=[
        ['Upload · shaping vs achieved','Mbps',[['shaping_ul_mbps','Shaping','#42d4f4'],['achieved_ul_mbps','Achieved','#55e4ab']]],
        ['Download · shaping vs achieved','Mbps',[['shaping_dl_mbps','Shaping','#42d4f4'],['achieved_dl_mbps','Achieved','#55e4ab']]],
        ['Latency · current vs baseline','ms',[['latency_ms','Current','#bb9eff'],['baseline_ms','Baseline','#55e4ab']]],
        ['Utilization · upload and download','%',[['ul_load_pct','Upload','#55e4ab'],['dl_load_pct','Download','#42d4f4']]],
        ['Latency delta · above / below baseline','ms',[['latency_delta_ms','Current − baseline','#ffc17a']]]
    ];
    function samplesOf(data){
        if(!Array.isArray(data?.sample_columns)||!Array.isArray(data?.samples))return [];
        return data.samples.filter(Array.isArray).map(row=>Object.fromEntries(data.sample_columns.map((col,i)=>[col,finite(row[i])])))
            .filter(r=>r.elapsed_seconds!==null&&r.elapsed_seconds!==undefined&&r.elapsed_seconds>=0)
            .sort((a,b)=>a.elapsed_seconds-b.elapsed_seconds);
    }
    const $=id=>document.getElementById(id);
    const html=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
    const svg=(tag,attrs,text)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs||{}))el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;return el;};
    function plot(container,samples,definition,duration,interval){
        const [title,unit,series]=definition;
        const panel=html('article',undefined,'autorate-chart-panel');
        panel.append(html('h3',title+' ('+unit+')'));
        const legend=html('div',undefined,'legend');
        for(const [,label,color] of series){
            const item=html('span'),swatch=html('i');swatch.style.background=color;item.append(swatch,document.createTextNode(label));legend.append(item);
        }
        panel.append(legend);
        const chart=svg('svg',{class:'chart',viewBox:'0 0 760 245',role:'img','aria-label':title+' ('+unit+') over elapsed test seconds'});
        panel.append(chart);container.append(panel);
        const vals=samples.flatMap(r=>series.map(([key])=>r[key]).filter(Number.isFinite));
        if(!vals.length){chart.append(svg('text',{x:380,y:120,'text-anchor':'middle',class:'axis'},'No observations for this metric'));return;}
        const W=760,H=245,L=60,R=16,T=16,B=40;
        let min=0,max=0;for(const v of vals){min=Math.min(min,v);max=Math.max(max,v);}
        if(min===max)max=min+1;
        const span=max-min; min=min<0?min-span*.08:0;max+=span*.10;
        const end=Math.max(1,finite(duration)||0,samples[samples.length-1].elapsed_seconds);
        const x=t=>L+(W-L-R)*t/end,y=v=>T+(H-T-B)*(max-v)/(max-min);
        for(let i=0;i<=4;i++){
            const v=min+(max-min)*i/4,yy=y(v);
            chart.append(svg('line',{x1:L,x2:W-R,y1:yy,y2:yy,class:'gridline'}),svg('text',{x:L-8,y:yy+4,'text-anchor':'end',class:'axis'},fmt(v,1)));
            const t=end*i/4;
            chart.append(svg('text',{x:x(t),y:H-15,'text-anchor':i===0?'start':i===4?'end':'middle',class:'axis'},fmt(t,end<10?1:0)+'s'));
        }
        if(min<0)chart.append(svg('line',{x1:L,x2:W-R,y1:y(0),y2:y(0),stroke:'#91a7c1','stroke-dasharray':'5 4'}));
        const maxGap=Math.max(.1,finite(interval)||1)*2.5;
        for(const [key,label,color] of series){
            let segment=[],prev=null;
            const draw=()=>{
                if(segment.length>1)chart.append(svg('polyline',{points:segment.join(' '),fill:'none',stroke:color,'stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'}));
                else if(segment.length===1){const [cx,cy]=segment[0].split(',');chart.append(svg('circle',{cx,cy,r:2.5,fill:color}));}
                segment=[];
            };
            const stride=Math.max(1,Math.ceil(samples.length/100));
            samples.forEach((r,i)=>{
                const value=r[key],time=r.elapsed_seconds;
                if(!Number.isFinite(value)){draw();prev=null;return;}
                if(prev!==null&&time-prev>maxGap)draw();
                const cx=x(time),cy=y(value);segment.push(cx.toFixed(2)+','+cy.toFixed(2));prev=time;
                if(i%stride===0||i===samples.length-1){
                    const dot=svg('circle',{cx,cy,r:2.5,fill:color});
                    dot.append(svg('title',{},fmt(time,2)+' s · '+label+': '+fmt(value,2)+' '+unit));chart.append(dot);
                }
            });
            draw();
        }
    }
    function render(sameRun,sidecars,selectedPhase){
        const panel=$('autoratePanel'),select=$('autoratePhase'),body=$('autorateStats'),charts=$('autorateCharts'),notice=$('autorateNotice');
        if(!panel)return;
        const enabled=sameRun.filter(row=>root.PxsResults.resolveState(row,sidecars.get(row.phase))==='on');
        panel.hidden=!enabled.length;
        if(!enabled.length)return;
        select.replaceChildren();
        for(const phase of [...new Set(enabled.map(r=>r.phase))]){
            const option=html('option',phase);option.value=phase;select.append(option);
        }
        if(enabled.some(r=>r.phase===selectedPhase))select.value=selectedPhase;
        const display=()=>{
            const phase=select.value,row=enabled.find(r=>r.phase===phase),data=sidecars.get(phase)?.autorate;
            body.replaceChildren();charts.replaceChildren();
            if(!data){
                notice.textContent='Autorate was ON, but detailed observations were not exported for this phase.';
                $('autorateMetrics').hidden=true;$('autorateStatsWrap').hidden=true;
                return;
            }
            const observations=samplesOf(data),count=finite(data.observation_count),interval=finite(data.sample_interval_seconds);
            notice.textContent=(count===null?observations.length:count)+' observations · '+(interval===null?'Unknown polling interval':interval+' s polling interval')+' · '+phase+'. State-file observations are not individual control-loop samples. Gaps indicate missing observations.';
            const meta=$('autorateMetrics');meta.replaceChildren();meta.hidden=false;
            for(const [name,value] of [
                ['Median latency delta',fmt(data.summary?.latency_delta_ms?.median)+' ms'],
                ['P90 latency delta',fmt(data.summary?.latency_delta_ms?.p90)+' ms'],
                ['Median download shaping',fmt(data.summary?.shaping_dl_mbps?.median)+' Mbps'],
                ['Median upload shaping',fmt(data.summary?.shaping_ul_mbps?.median)+' Mbps']
            ]){
                const card=html('div',undefined,'field');card.append(html('span',name,'label'),html('span',value.startsWith('—')?'—':value,'value'));meta.append(card);
            }
            $('autorateStatsWrap').hidden=false;
            for(const [key,label,unit] of metrics){
                const tr=html('tr');tr.append(html('td',label+' ('+unit+')'));
                for(const stat of statistics)tr.append(html('td',fmt(data.summary?.[key]?.[stat]),stat==='p90'?'autorate-p90':''));
                body.append(tr);
            }
            if(!observations.length){charts.append(html('p','No valid time-series observations were exported.'));return;}
            for(const def of definitions)plot(charts,observations,def,row?.seconds,interval);
        };
        select.onchange=display;display();
    }
    // Config values are captured by the CLI at startup and read only from
    // the selected measurement's sidecar. Never query current router settings.
    function renderConfiguration(state,config){
        const panel=$('autorateConfigPanel'),notice=$('autorateConfigNotice'),content=$('autorateConfigContent');
        const fields=$('autorateConfigFields'),rates=$('autorateConfigRates');
        panel.hidden=state!=='on';
        fields.replaceChildren();rates.replaceChildren();content.hidden=true;
        if(panel.hidden)return;
        if(!config||typeof config!=='object'||Array.isArray(config)){
            notice.textContent='Autorate was enabled, but this measurement predates configuration snapshots or its supplemental export is unavailable.';
            return;
        }
        notice.textContent='QoSmate settings recorded at the start of this test. Auto rates show the configured default policy, not a measured runtime limit.';
        content.hidden=false;
        const unit=(v,suffix)=>finite(v)===null?'—':String(Number(v))+suffix;
        const flag=v=>v===true?'Enabled':v===false?'Disabled':'Unknown';
        const rateUnit=v=>finite(v)===null?'—':Number(v)>=1000?String(Number((Number(v)/1000).toFixed(3)))+' Mbps':String(Number(v))+' Kbps';
        const rate=v=>v?.mode==='auto'&&finite(v.percent_of_configured)!==null?'Auto · '+v.percent_of_configured+'% of configured':v?.mode==='fixed'?rateUnit(v.kbps):'—';
        const reflectors=Array.isArray(config.reflectors)?config.reflectors.filter(v=>typeof v==='string'&&v.trim()).join(', '):'';
        for(const [label,value] of [
            ['Autorate interval',unit(config.interval_ms,' ms')],
            ['Reflection hosts',reflectors||'—'],
            ['Log changes',flag(config.log_changes)],
            ['Persistent history',flag(config.persistent_history)],
            ['Increase threshold',unit(config.increase_threshold_ms,' ms')],
            ['Decrease threshold',unit(config.decrease_threshold_ms,' ms')],
            ['Increase refractory wait',unit(config.increase_wait_seconds,' s')],
            ['Decrease refractory wait',unit(config.decrease_wait_seconds,' s')],
            ['Increase adjustment factor',unit(config.increase_factor_pct,'%')],
            ['Decrease adjustment factor',unit(config.decrease_factor_pct,'%')],
            ['History location',typeof config.history_location==='string'?config.history_location:'—']
        ]){
            const card=html('div',undefined,'field');card.append(html('span',label,'label'),html('span',value,'value'));fields.append(card);
        }
        for(const [direction,key] of [['Upload','ul'],['Download','dl']]){
            const row=html('tr');
            [direction,rateUnit(config['configured_'+key+'_kbps']),rate(config['base_'+key]),rate(config['min_'+key]),rate(config['max_'+key])].forEach(v=>row.append(html('td',v)));
            rates.append(row);
        }
    }
    root.PxsAutorate={samplesOf,render,renderConfiguration};
})(typeof globalThis!=='undefined'?globalThis:window);
