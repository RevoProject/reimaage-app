<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { menuDefinitions, type MenuItem } from '../../data/menuDefinitions';
  import { runAction } from '../../services/actions';
  import ToolOptions from '../editor/ToolOptions.svelte';
  import CommandSearch from './CommandSearch.svelte';
  import type { Command } from '../../services/commandSearch';
  import { tools } from '../../data/tools';
  import {
    Share, Bell, User, Undo2, Redo2, FolderOpen, Save, Download, ChevronRight,
  } from '@lucide/svelte';

  let openMenu = $state<string | null>(null);
  function toggleMenu(name: string) { openMenu = openMenu === name ? null : name; }
  function closeMenu() { openMenu = null; }

  function handleAction(action: string | undefined) {
    closeMenu();
    if (action) runAction(action);
  }

  // Search index built from the menus and tools, so new entries are searchable automatically.
  const searchableCommands: Command[] = (() => {
    const found = new Map<string, Command>();
    const add = (item: MenuItem, group: string) => {
      if (item.mobileOnly) return;
      if (item.children) { item.children.forEach(child => add(child, `${group} › ${item.label}`)); return; }
      if (!item.action || found.has(item.action)) return;
      found.set(item.action, { id: item.action, label: item.label, group, shortcut: item.shortcut, icon: item.icon });
    };
    for (const tool of tools) {
      found.set(`tool:${tool.id}`, { id: `tool:${tool.id}`, label: `${tool.label} Tool`, group: 'Tools', shortcut: tool.shortcut });
    }
    for (const menu of menuDefinitions) menu.items.forEach(item => add(item, menu.name));
    return [...found.values()];
  })();
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<header class="topbar" onclick={closeMenu} onkeydown={(e) => { if (e.key === "Escape") closeMenu(); }}>
  <div class="topbar-main">
    <div class="logo-area">
      <span class="logo-icon">R</span>
      <span class="logo-text">ReImaage</span>
    </div>
    <nav class="menu-items">
      {#each menuDefinitions as { name: item, items }}
        <div class="menu-wrapper">
          <button class={['menu-item', { active: openMenu === item }]}
            onclick={(e) => { e.stopPropagation(); toggleMenu(item); }}>
            {item}
          </button>
          {#if openMenu === item}
            <div class="dropdown" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()}>
              {#each items.filter(i => !i.mobileOnly) as mi}
                {#if mi.type === 'separator'}
                  <div class="sep"></div>
                {:else if mi.children}
                  <div class="dropdown-submenu">
                    <button class="dropdown-item">
                      <span class="mi-icon"><ChevronRight size={14} /></span>
                      <span class="mi-label">{mi.label}</span>
                      <span class="mi-arrow"><ChevronRight size={12} /></span>
                    </button>
                    <div class="submenu">
                      {#each mi.children as child}
                        <button class="dropdown-item"
                          onclick={() => handleAction(child.action)}>
                          <span class="mi-label">{child.label}</span>
                          {#if child.shortcut}
                            <span class="shortcut">{child.shortcut}</span>
                          {/if}
                        </button>
                      {/each}
                    </div>
                  </div>
                {:else}
                  <button class="dropdown-item"
                    onclick={() => handleAction(mi.action)}>
                    <span class="mi-icon">{#if mi.icon}<mi.icon size={14} />{/if}</span>
                    <span class="mi-label">{mi.label}</span>
                    {#if mi.shortcut}
                      <span class="shortcut">{mi.shortcut}</span>
                    {/if}
                  </button>
                {/if}
              {/each}
            </div>
          {/if}
        </div>
      {/each}
    </nav>
    <CommandSearch commands={searchableCommands} onrun={(command) => runAction(command.id)} onopen={closeMenu} />
    <div class="topbar-right">
      <button class="icon-btn" onclick={() => runAction('open-image')} title="Open Image (Ctrl+O)"><FolderOpen size={15} /></button>
      <button class="icon-btn" onclick={() => runAction('save')} title="Save (Ctrl+S)"><Save size={15} /></button>
      <button class="icon-btn" onclick={() => modals.exportOpen = true} title="Export (Ctrl+Alt+Shift+S)"><Download size={15} /></button>
      <button class="share-btn" onclick={() => runAction('share')}>
        <Share size={14} />
        Share
      </button>
      <button class="icon-btn" onclick={() => { modals.notificationsOpen = !modals.notificationsOpen; }} title="Notifications">
        <Bell size={16} />
        {#if ui.notifications.length > 0}
          <span class="notif-badge"></span>
        {/if}
      </button>
      <button class="icon-btn avatar-btn" title="Account" onclick={() => ui.notify('ReImaage has no accounts. Your work stays on this device.', 'info')}><User size={16} /></button>
    </div>
  </div>

  <div class="context-bar">
    <div class="context-left">
      <button class={['icon-btn sm', { disabled: !editor.canUndo }]} onclick={() => editor.undo()} title="Undo (Ctrl+Z)">
        <Undo2 size={14} />
      </button>
      <button class={['icon-btn sm', { disabled: !editor.canRedo }]} onclick={() => editor.redo()} title="Redo (Ctrl+Shift+Z)">
        <Redo2 size={14} />
      </button>
      <div class="ctx-sep"></div>

      <ToolOptions />
    </div>
    <div class="context-right">
      <select class="ctx-select" bind:value={editor.contextBlendMode}>
        <option>Normal</option><option>Multiply</option><option>Screen</option>
        <option>Overlay</option><option>Darken</option><option>Lighten</option>
        <option>Color Dodge</option><option>Color Burn</option><option>Hard Light</option>
        <option>Soft Light</option><option>Difference</option><option>Exclusion</option>
        <option>Hue</option><option>Saturation</option><option>Color</option>
        <option>Luminosity</option>
      </select>
      <div class="ctx-sep"></div>
      <span class="ctx-label">Opacity:</span>
      <input type="range" min="0" max="100" value={editor.contextOpacity}
        oninput={(e) => { editor.contextOpacity = parseInt((e.target as HTMLInputElement).value); }}
        class="opacity-slider" />
      <span class="ctx-value">{editor.contextOpacity}%</span>
    </div>
  </div>
</header>

<style>
  .topbar { background: var(--bg-panel); border-bottom: 1px solid var(--border); user-select: none; flex-shrink: 0; position: relative; z-index: 100; }
  .topbar-main { display: flex; align-items: center; height: var(--topbar-height); padding: 0 12px; gap: 4px; }
  .logo-area { display: flex; align-items: center; gap: 6px; margin-right: 12px; flex-shrink: 0; }
  .logo-icon { width: 22px; height: 22px; background: var(--accent); border-radius: var(--radius-sm); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white; }
  .logo-text { font-weight: 600; font-size: 14px; color: var(--text-primary); letter-spacing: -0.3px; }
  .menu-items { display: flex; gap: 0; }
  .menu-wrapper { position: relative; }
  .menu-item { padding: 4px 8px; font-size: 12px; color: var(--text-secondary); border-radius: var(--radius-sm); transition: all 0.12s; }
  .menu-item:hover, .menu-item.active { color: var(--text-primary); background: var(--bg-elevated); }
  .dropdown { position: absolute; top: 100%; left: 0; min-width: 230px; background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-md); box-shadow: var(--shadow-lg); padding: 4px 0; z-index: 200; }
  .dropdown-item { display: flex; align-items: center; width: 100%; padding: 5px 12px; font-size: 12px; color: var(--text-secondary); text-align: left; gap: 8px; }
  .dropdown-item:hover { background: var(--bg-elevated); color: var(--text-primary); }
  .dropdown-submenu { position: relative; }
  .dropdown-submenu .submenu { display: none; position: absolute; left: 100%; top: -4px; min-width: 200px; background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-md); box-shadow: var(--shadow-lg); padding: 4px 0; }
  .dropdown-submenu:hover .submenu, .dropdown-submenu:focus-within .submenu { display: block; }
  .mi-arrow { margin-left: auto; display: flex; align-items: center; color: var(--text-muted); }
  .mi-icon { display: flex; align-items: center; width: 16px; flex-shrink: 0; color: var(--text-muted); }
  .dropdown-item:hover .mi-icon { color: var(--text-secondary); }
  .mi-label { flex: 1; }
  .shortcut { font-size: 11px; color: var(--text-muted); margin-left: auto; }
  .sep { height: 1px; background: var(--border); margin: 4px 0; }
  .topbar-right { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
  .share-btn { display: flex; align-items: center; gap: 5px; padding: 5px 14px; background: var(--accent); color: white; border-radius: var(--radius-md); font-size: 12px; font-weight: 500; transition: background 0.15s; }
  .share-btn:hover { background: var(--accent-strong); }
  .icon-btn { display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: var(--radius-sm); color: var(--text-secondary); transition: all 0.12s; position: relative; }
  .icon-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .icon-btn.sm { width: 26px; height: 26px; }
  .icon-btn.disabled { opacity: 0.3; pointer-events: none; }
  .notif-badge { position: absolute; top: 2px; right: 2px; width: 8px; height: 8px; background: var(--danger); border-radius: 50%; font-size: 0; }
  .avatar-btn { border: 1px solid var(--border); }
  .context-bar { display: flex; align-items: center; height: var(--contextbar-height); padding: 0 12px; gap: 8px; border-top: 1px solid var(--border); overflow-x: auto; }
  .context-left, .context-right { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .context-right { margin-left: auto; }
  .ctx-sep { width: 1px; height: 16px; background: var(--border); margin: 0 2px; flex-shrink: 0; }
  .ctx-label { font-size: 11px; color: var(--text-muted); white-space: nowrap; }
  .ctx-value { font-size: 11px; color: var(--text-secondary); min-width: 32px; text-align: right; }
  .ctx-select { height: 24px; font-size: 11px; padding: 0 6px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--text-primary); outline: none; }
  .ctx-select:focus { border-color: var(--accent); }
  .opacity-slider { width: 80px; }
  :global(.icon-btn.active) { color: var(--accent) !important; background: var(--accent-dim) !important; }
</style>
