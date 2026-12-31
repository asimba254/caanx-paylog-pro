/* CAANX PayLog Pro — workspace, team and cloud snapshot layer. */
(() => {
  const $ = (id) => document.getElementById(id);
  const state = { user:null, workspaces:[], active:null, role:null, members:[], invites:[], revision:0, ready:false, syncing:false, timer:null };
  const notify = (message, error=false) => {
    const el=$('workspace-message'); if(el){el.textContent=message;el.dataset.error=error?'true':'false';}
  };
  const client = () => window.CAANXAuth;
  const rpc = async (name,args={}) => {
    const {data,error}=await client().rpc(name,args);
    if(error) throw error;
    return data;
  };
  const canManage = () => ['owner','admin'].includes(state.role);
  const safe = (v) => window.PayLogStorage.escapeHtml(v ?? '');
  const currentBackup = () => window.PayLogStorage.exportBackup();
  const setLocal = (payload) => {
    if(!payload || typeof payload!=='object') return;
    const result=window.PayLogStorage.importBackup(payload);
    if(!result.ok) throw new Error(result.message);
  };
  async function refreshWorkspaces() {
    const {data,error}=await client().from('paylog_workspaces').select('id,name,base_currency,created_at').order('created_at',{ascending:true});
    if(error) throw error;
    state.workspaces=data||[];
    $('workspace-empty').hidden=state.workspaces.length>0;
    const select=$('workspace-select');
    if(select){
      select.innerHTML=state.workspaces.map(w=>'<option value="'+safe(w.id)+'">'+safe(w.name)+'</option>').join('');
      select.disabled=!state.workspaces.length;
      if(state.active && state.workspaces.some(w=>w.id===state.active)) select.value=state.active;
    }
  }
  async function loadWorkspace(id) {
    if(!id) return;
    state.ready=false;
    const {data:memberRows,error:memberError}=await client().from('paylog_workspace_members').select('role').eq('workspace_id',id).eq('user_id',state.user.id).maybeSingle();
    if(memberError) throw memberError;
    if(!memberRows) throw new Error('Your account is not a member of this workspace.');
    const {data:snapshot,error}=await client().from('paylog_workspace_snapshots').select('revision,payload').eq('workspace_id',id).maybeSingle();
    if(error) throw error;
    state.active=id; state.role=memberRows.role; state.revision=Number(snapshot?.revision||0);
    if(snapshot?.payload) setLocal(snapshot.payload);
    else if(state.revision===0) await saveSnapshot(true);
    const active=state.workspaces.find(w=>w.id===id);
    if(active) $('biz-pill').textContent=active.name;
    $('workspace-role').textContent=state.role==='member'?'Staff':state.role;
    $('workspace-admin-tools').hidden=!canManage();
    $('workspace-admin-invites').hidden=!canManage();
    document.querySelectorAll('#view-sales form, #view-expenses form, #view-inventory form, #view-contacts form, #settings-form').forEach(form=>form.querySelectorAll('input,select,textarea,button').forEach(el=>el.disabled=state.role==='member'));
    ['restore-btn','reset-all-btn','global-currency','caanx-sync-fx'].forEach(id=>{if($(id)) $(id).disabled=state.role==='member';});
    // The global currency/FX controls are injected after the main app boots.
    const lockGlobalControls=()=>{
      ['global-currency','caanx-sync-fx'].forEach(controlId=>{
        const control=$(controlId);
        if(control) control.disabled=state.role==='member';
      });
    };
    lockGlobalControls();
    if(!state.globalControlObserver){
      state.globalControlObserver=new MutationObserver(lockGlobalControls);
      state.globalControlObserver.observe(document.body,{childList:true,subtree:true});
    }
    $('workspace-select').value=id;
    await refreshTeam();
    state.ready=true;
    window.PayLogApp?.refreshAll();
    notify('Workspace loaded. Cloud sync is active.');
  }
  async function saveSnapshot(initial=false) {
    if(!state.active || !state.ready && !initial || state.role==='member' && !initial) return;
    const payload=currentBackup();
    state.syncing=true;
    try {
      const rows=await rpc('paylog_workspace_save_snapshot',{p_workspace_id:state.active,p_payload:payload,p_expected_revision:state.revision});
      const result=Array.isArray(rows)?rows[0]:rows;
      if(!result?.saved) throw new Error('This workspace changed elsewhere. Reload it before saving again.');
      state.revision=Number(result.revision);
      notify('All changes synced.');
    } catch(error) {
      notify('Cloud sync issue: '+error.message,true);
      console.error('[PayLog workspace sync]',error);
    } finally { state.syncing=false; }
  }
  function scheduleSync() {
    if(!state.ready || !state.active || state.role==='member') return;
    clearTimeout(state.timer);
    state.timer=setTimeout(()=>saveSnapshot(),900);
  }
  async function refreshTeam() {
    const [members,invites]=await Promise.all([
      rpc('paylog_workspace_list_members',{p_workspace_id:state.active}),
      canManage()?rpc('paylog_workspace_list_pending_invites',{p_workspace_id:state.active}):Promise.resolve([])
    ]);
    state.members=members||[]; state.invites=invites||[];
    renderTeam();
  }
  function renderTeam() {
    const body=$('workspace-members-body');
    if(body) body.innerHTML=state.members.map(m=>{
      const role=m.role==='member'?'Staff':m.role;
      const controls=canManage() && m.user_id!==state.user.id && m.role!=='owner'
        ? '<select data-member-role="'+safe(m.user_id)+'"><option value="member" '+(m.role==='member'?'selected':'')+'>Staff</option><option value="admin" '+(m.role==='admin'?'selected':'')+'>Admin</option></select> <button type="button" class="pl-btn-sm" data-remove-member="'+safe(m.user_id)+'">Remove</button>'
        : '<span>'+safe(role)+'</span>';
      return '<tr><td>'+safe(m.display_name||m.email||m.user_id)+'</td><td>'+safe(m.email||'')+'</td><td>'+controls+'</td></tr>';
    }).join('');
    const invites=$('workspace-invites-body');
    if(invites) invites.innerHTML=state.invites.map(i=>'<tr><td>'+safe(i.email)+'</td><td>'+safe(i.role==='member'?'Staff':i.role)+'</td><td>'+new Date(i.expires_at).toLocaleDateString()+'</td><td><button type="button" class="pl-btn-sm" data-revoke-invite="'+safe(i.id)+'">Revoke</button></td></tr>').join('');
  }
  async function digest(value) {
    const bytes=new TextEncoder().encode(value);
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join('');
  }
  function token() {
    const bytes=new Uint8Array(32); crypto.getRandomValues(bytes);
    return Array.from(bytes).map(b=>b.toString(16).padStart(2,'0')).join('');
  }
  async function acceptInviteFromUrl() {
    const params=new URLSearchParams(location.search); const raw=params.get('paylog_invite');
    if(!raw) return false;
    const hash=await digest(raw);
    const rows=await rpc('paylog_accept_workspace_invite',{p_token_hash:hash});
    const accepted=Array.isArray(rows)?rows[0]:rows;
    history.replaceState({},'',location.pathname);
    notify('Invitation accepted for '+(accepted?.workspace_name||'your workspace')+'.');
    return true;
  }
  let bootedFor = null;
  let authListenerRegistered = false;
  async function boot(user) {
    if(!client()) return;
    if(!authListenerRegistered){
      authListenerRegistered=true;
      client().auth.onAuthStateChange((_event,session)=>{
        if(!session){state.ready=false;state.active=null;bootedFor=null;state.user=null;}
        else if(bootedFor!==session.user.id) boot(session.user);
      });
    }
    state.user=user || (await client().auth.getUser()).data.user;
    if(!state.user || bootedFor===state.user.id) return;
    bootedFor=state.user.id;
    try {
      const accepted=await acceptInviteFromUrl();
      await refreshWorkspaces();
      if(state.workspaces.length) {
        const chosen=state.workspaces[0].id;
        await loadWorkspace(chosen);
      } else {
        $('workspace-empty').hidden=false;
        $('workspace-select').disabled=true;
      }
      if(accepted) await refreshWorkspaces();
    } catch(error) { notify(error.message||'Could not load workspace.',true); }

  }
  $('workspace-select')?.addEventListener('change',async e=>{
    try {
      if(state.ready) await saveSnapshot();
      await loadWorkspace(e.target.value);
    } catch(error){notify(error.message,true);}
  });
  $('workspace-create-form')?.addEventListener('submit',async e=>{
    e.preventDefault();
    try {
      const name=$('workspace-new-name').value.trim();
      const currency=$('workspace-new-currency').value;
      const id=await rpc('paylog_create_workspace',{p_name:name,p_base_currency:currency});
      await refreshWorkspaces(); await loadWorkspace(id);
      $('workspace-new-name').value='';
      notify('Workspace created.');
    } catch(error){notify(error.message,true);}
  });
  $('workspace-invite-form')?.addEventListener('submit',async e=>{
    e.preventDefault();
    try {
      if(!canManage()) throw new Error('Only owners and admins can invite members.');
      const email=$('workspace-invite-email').value.trim().toLowerCase();
      const role=$('workspace-invite-role').value;
      const raw=token(), hash=await digest(raw);
      await rpc('paylog_create_workspace_invite',{p_workspace_id:state.active,p_email:email,p_role:role,p_token_hash:hash});
      const link=new URL(location.href); link.searchParams.set('paylog_invite',raw);
      await navigator.clipboard.writeText(link.toString());
      $('workspace-invite-email').value='';
      await refreshTeam();
      notify('Invitation created. Secure invite link copied; send it to '+email+'.');
    } catch(error){notify(error.message||'Could not create invitation.',true);}
  });
  $('workspace-members-body')?.addEventListener('change',async e=>{
    const id=e.target.dataset.memberRole; if(!id) return;
    try { await rpc('paylog_workspace_update_member_role',{p_workspace_id:state.active,p_target_user_id:id,p_new_role:e.target.value}); await refreshTeam(); notify('Member role updated.'); }
    catch(error){notify(error.message,true);}
  });
  $('workspace-members-body')?.addEventListener('click',async e=>{
    const id=e.target.dataset.removeMember; if(!id) return;
    if(!confirm('Remove this member from the workspace?')) return;
    try { await rpc('paylog_workspace_remove_member',{p_workspace_id:state.active,p_target_user_id:id}); await refreshTeam(); notify('Member removed.'); }
    catch(error){notify(error.message,true);}
  });
  $('workspace-invites-body')?.addEventListener('click',async e=>{
    const id=e.target.dataset.revokeInvite; if(!id) return;
    try { await rpc('paylog_workspace_revoke_invite',{p_workspace_id:state.active,p_invite_id:id}); await refreshTeam(); notify('Invitation revoked.'); }
    catch(error){notify(error.message,true);}
  });
  window.addEventListener('paylog:storage-change',scheduleSync);
  window.PayLogWorkspace={getState:()=>({...state}),refresh:refreshWorkspaces,sync:saveSnapshot};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>boot()); else boot();
})();
