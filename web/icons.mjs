const paths={
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 16v-5m0-4v.5',
  download:'M3 15v5h18v-5M12 3v12m-5-5 5 5 5-5',
  play:'M7 4l12 8-12 8Z',pause:'M6 5h4v14H6ZM14 5h4v14h-4Z',
  previous:'M4 9a9 9 0 1 1-.5 6M4 4v5h5',forward:'M20 9a9 9 0 1 0 .5 6M20 4v5h-5',
  pitch:'M2 4h20v16H2ZM12 4v5m0 6v5M9 12a3 3 0 1 1 6 0a3 3 0 1 1-6 0M2 9h3v6H2M22 9h-3v6h3',
  shape:'M5 8l7-5 8 5-2 11H6ZM9 12h6m-3-3v6',
  space:'M3 4h18v16H3Zm0 6 7 3 5-5V4m0 4 6 5M10 13v7',
  heat:'M12 2C9 7 14 9 8 12c-1-2-1-3-1-5C-3 26 26 27 19 10q-2-5-7-8Z M12 14q-6 6 0 7 5-1 0-7Z',
  ball:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7l5 4-2 5H9l-2-5ZM12 7V2m5 9 5-2m-7 7 3 4m-9-4-3 4m1-9L2 9',
  close:'M5 5l14 14M5 19 19 5',chevron:'M9 6l6 6-6 6'
};
export function icon(name){
  const label=['previous','forward'].includes(name)?'<text x="12" y="16" stroke="none" fill="currentColor" font-size="9" font-weight="650" text-anchor="middle">10</text>':'';
  const fill=['play','pause'].includes(name)?'currentColor':'none';
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+fill+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/>'+label+'</svg>';
}
