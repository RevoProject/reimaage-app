<script lang="ts">
  import { Search } from '@lucide/svelte';
  import { searchCommands, type Command } from '../../services/commandSearch';

  let { commands, onrun, onopen }: {
    commands: Command[];
    onrun: (command: Command) => void;
    onopen?: () => void;
  } = $props();

  const isMac = navigator.platform.toUpperCase().includes('MAC');
  const hint = isMac ? '⌘K' : 'Ctrl+K';

  let inputEl: HTMLInputElement | undefined = $state();
  let listEl: HTMLDivElement | undefined = $state();
  let query = $state('');
  let open = $state(false);
  let activeIndex = $state(0);

  const results = $derived(searchCommands(commands, query));

  function openSearch() {
    open = true;
    activeIndex = 0;
    onopen?.();
  }

  function close() {
    open = false;
    query = '';
    activeIndex = 0;
    // Give the keyboard back to the editor so single-key tool shortcuts work.
    inputEl?.blur();
  }

  function run(command: Command | undefined) {
    if (!command) return;
    close();
    onrun(command);
  }

  function move(delta: number) {
    if (results.length === 0) return;
    activeIndex = (activeIndex + delta + results.length) % results.length;
    requestAnimationFrame(() => {
      listEl?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    });
  }

  function onKeydown(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.isComposing) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); run(results[activeIndex]); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (isSearchShortcut(e)) { e.preventDefault(); inputEl?.select(); }
  }

  function isSearchShortcut(e: KeyboardEvent) {
    return (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k';
  }

  function onWindowKeydown(e: KeyboardEvent) {
    if (!isSearchShortcut(e)) return;
    e.preventDefault();
    // An open dialog keeps the focus.
    if (document.querySelector('[role="dialog"]')) return;
    inputEl?.focus();
  }
</script>

<svelte:window onkeydown={onWindowKeydown} />

<div class={['command-search', { open }]}>
  <div class="field">
    <span class="field-icon"><Search size={13} /></span>
    <input
      bind:this={inputEl}
      bind:value={query}
      type="text"
      placeholder="Search functions"
      autocomplete="off"
      spellcheck="false"
      role="combobox"
      aria-label="Search functions"
      aria-expanded={open}
      aria-controls="command-search-list"
      aria-autocomplete="list"
      aria-activedescendant={open && results.length > 0 ? `command-option-${activeIndex}` : undefined}
      onfocus={openSearch}
      onblur={() => { open = false; query = ''; }}
      oninput={() => { activeIndex = 0; }}
      onkeydown={onKeydown}
    />
    <kbd>{hint}</kbd>
  </div>

  {#if open}
    <!-- Keep focus in the input while the list is clicked or scrolled. -->
    <div class="results" id="command-search-list" role="listbox" aria-label="Functions" tabindex="-1"
      bind:this={listEl} onmousedown={(e) => e.preventDefault()}>
      {#each results as command, i (command.id)}
        <button
          class={['result', { active: i === activeIndex }]}
          id="command-option-{i}"
          role="option"
          tabindex="-1"
          aria-selected={i === activeIndex}
          onmousemove={() => { activeIndex = i; }}
          onclick={() => run(command)}
        >
          <span class="result-icon">{#if command.icon}<command.icon size={14} />{/if}</span>
          <span class="result-label">{command.label}</span>
          <span class="result-group">{command.group}</span>
          {#if command.shortcut}<span class="result-shortcut">{command.shortcut}</span>{/if}
        </button>
      {:else}
        <p class="empty">No function matches “{query}”</p>
      {/each}
    </div>
  {/if}
</div>

<style>
  .command-search { position: relative; flex: 1 1 260px; min-width: 0; max-width: 340px; margin: 0 auto; }
  .field { display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 8px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-md); cursor: text; }
  .field:focus-within { border-color: var(--accent); }
  .field-icon { display: flex; flex-shrink: 0; color: var(--text-muted); }
  .field input { flex: 1; min-width: 0; width: 100%; height: 100%; padding: 0; font-size: 12px; background: transparent; border: none; outline: none; color: var(--text-primary); }
  .field input::placeholder { color: var(--text-muted); }
  kbd { flex-shrink: 0; font-family: inherit; font-size: 10px; color: var(--text-muted); }
  .results { position: absolute; top: calc(100% + 4px); left: 50%; transform: translateX(-50%); width: 100%; min-width: 340px; max-height: min(420px, 60vh); overflow-y: auto; padding: 4px 0; background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-md); box-shadow: var(--shadow-lg); z-index: 200; }
  .result { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 12px; font-size: 12px; color: var(--text-secondary); text-align: left; }
  .result.active { background: var(--bg-elevated); color: var(--text-primary); }
  .result-icon { display: flex; align-items: center; width: 16px; flex-shrink: 0; color: var(--text-muted); }
  .result-label { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .result-group, .result-shortcut { flex-shrink: 0; font-size: 11px; color: var(--text-muted); }
  .result-shortcut { min-width: 40px; text-align: right; }
  .empty { padding: 10px 12px; font-size: 12px; color: var(--text-muted); }

  /* Menu and icons leave no room for a field here: show a magnifier that opens over the bar. */
  @media (max-width: 1080px) {
    .command-search { flex: 0 0 30px; }
    .command-search:not(.open) .field { padding: 0 8px; cursor: pointer; }
    .command-search:not(.open) .field input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
    .command-search:not(.open) kbd { display: none; }
    .command-search.open .field { position: absolute; top: -13px; right: 0; width: 340px; z-index: 201; }
    .command-search.open .results { top: 17px; left: auto; right: 0; transform: none; width: 340px; }
  }
</style>
