// The canonical sidebar markup lives in index.html and is retained by render_page on every route.
export function initSidebar(root=document.getElementById('sidebar'),path=location.pathname){
  if(!root)return;
  const route=path.replace(/\/+$/,'')||'/';
  for(const link of root.querySelectorAll('.nav-item[href]')){
    const href=link.getAttribute('href');
    const active=href==='/'?route==='/':route===href||route.startsWith(href+'/');
    link.classList.toggle('active',active);
    if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  }
}
