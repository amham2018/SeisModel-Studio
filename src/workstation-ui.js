(() => {
    const workspace=$('workspace'), panel=$('parameterScroll'), filter=$('parameterFilter');
    const tabs=[...document.querySelectorAll('#workspaceNavigation .workflow > .step-button')];
    tabs.forEach((tab,i)=>{tab.dataset.number=(i+1)+'.';});
    $('workstationResources').append($('studioResourceMonitor'));

    function updateStatus() {
        const badge=$('workstationLive');
        if(regionalWorkspaceActive){
            badge.textContent=busy?'Regional · generating':D?.c.regional&&!liveDirty?'Regional · up to date':'Regional modeling';
            badge.dataset.live=D?.c.regional&&!liveDirty?'ready':'manual';
        }else if(!$('liveUpdate').checked){
            badge.textContent='Manual updates';
            badge.dataset.live='manual';
        }else{
            const ready=!!D&&!liveDirty;
            badge.textContent=ready?'Live · up to date':'Live · updating';
            badge.dataset.live=ready?'ready':'working';
        }
        const context=$('workstationContext');
        const id=regionalState.survey?.regionId;
        context.textContent=regionalWorkspaceActive
            ? id ? regionalGet(id).name+' · '+val('dim') : 'Regional survey · '+val('dim')
            : val('structure')+' · '+val('dim');
    }

    function currentPanel() {
        return regionalWorkspaceActive
            ? panel.querySelector('#regionalWorkspace > section:not([hidden])')
            : panel.querySelector(':scope > .workflow-page:not([hidden])');
    }

    function filterParameters() {
        for(const field of panel.querySelectorAll('[data-workstation-filtered]'))delete field.dataset.workstationFiltered;
        const section=currentPanel();
        const title=section?.querySelector('h2,h3')?.textContent??'Model parameters';
        $('parameterTitle').textContent=title==='Survey geometry'?'Survey parameters':title;
        const terms=filter.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
        const status=$('parameterFilterStatus');
        status.hidden=true;
        if(!section||!terms.length)return;
        let visible=0;
        for(const label of section.querySelectorAll('label')){
            const control=label.control;
            if(!control||control.type==='hidden')continue;
            const wrapper=label.parentElement;
            const singleField=wrapper!==section&&wrapper.querySelectorAll('label').length===1&&wrapper.contains(control);
            const title=label.textContent.trim().toLowerCase();
            if(terms.every(term=>title.includes(term))){
                visible++;
                continue;
            }
            if(singleField)wrapper.dataset.workstationFiltered='';
            else if(label.contains(control))label.dataset.workstationFiltered='';
            else{
                label.dataset.workstationFiltered='';
                control.dataset.workstationFiltered='';
            }
        }
        if(!visible){
            status.textContent='No matching fields in this step.';
            status.hidden=false;
        }
    }

    function setCollapsed(collapsed) {
        const button=$('parameterCollapse');
        workspace.dataset.parameters=collapsed?'collapsed':'expanded';
        const label=collapsed?'Expand parameters':'Collapse parameters';
        button.textContent=collapsed?'»':'«';
        button.title=label;
        button.setAttribute('aria-label',label);
        button.setAttribute('aria-expanded',String(!collapsed));
    }

    $('parameterCollapse').onclick=()=>setCollapsed(workspace.dataset.parameters!=='collapsed');
    filter.addEventListener('input',filterParameters);
    filter.addEventListener('keydown',event=>{
        if(event.key==='Escape'){
            filter.value='';
            filterParameters();
        }
    });
    for(const button of [$('chooseInspired'),$('chooseRegional')]){
        button.addEventListener('click',()=>{filter.value='';setCollapsed(false);filterParameters();updateStatus();});
    }
    new MutationObserver(filterParameters).observe(panel,{subtree:true,attributes:true,attributeFilter:['hidden']});
    const statusObserver=new MutationObserver(updateStatus);
    for(const id of ['status','liveInfo'])statusObserver.observe($(id),{subtree:true,childList:true,characterData:true});
    document.addEventListener('seismodel-generated',updateStatus);
    for(const id of ['structure','dim','liveUpdate'])$(id).addEventListener('change',updateStatus);
    filterParameters();
    updateStatus();
})();
