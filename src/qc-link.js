// Keep this control adjacent to QC. Navigation runs in studio-views.js, outside
// QC's own drawing and zoom scope, so it uses the main section's coordinates.
(()=>{
    const link=document.createElement('button');
    link.id='wsLink';
    link.type='button';
    link.title='Link seismic and Earth cursors (L)';
    link.setAttribute('aria-label','Link seismic and Earth cursors');
    link.setAttribute('aria-pressed','false');
    link.innerHTML='<svg class="workspace-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M10 14l4-4M8 11l-3 3a4 4 0 0 0 6 6l3-3M16 13l3-3a4 4 0 0 0-6-6l-3 3"/></svg>';
    $('openQuality').after(link);
})();
