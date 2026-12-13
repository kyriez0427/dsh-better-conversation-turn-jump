/**
 * better-jump-to-prompt — Client half.
 *
 * Docks a compact prev/next pair just above the host's turn rail and walks the
 * reader between their own prompts. The host exposes no "scroll to message"
 * API, so the row geometry comes from the rendered contract
 * (`data-conversation-scroll`, `data-chat-flow-kind`, `data-chat-node-key`);
 * every such read is confined to this file and every failure degrades to
 * "render nothing".
 */
window.__ModuleLoader__.load({
  id: 'better-jump-to-prompt',
  factory(require) {
    const React = require('react')
    const { useEffect, useState } = React
    const h = React.createElement

    const NS = 'better-jump-to-prompt'
    /** Top gap the host's own turn jump uses (`scrollToTurn` aligns at 24px). */
    const OFFSET_PX = 24
    const GAP_PX = 8
    const BUTTON_PX = 28
    const STACK_HEIGHT_PX = BUTTON_PX * 2 + 6
    /** Left gutter must fit the rail-like column before anything is shown. */
    const MIN_GUTTER_PX = 44
    const SYNC_MS = 250

    const DICTS = {
      en: { prev: 'Previous prompt', next: 'Next prompt', label: 'Prompt navigation' },
      zh: { prev: '上一条提问', next: '下一条提问', label: '提问跳转' },
      ja: { prev: '前のプロンプト', next: '次のプロンプト', label: 'プロンプト移動' },
      es: { prev: 'Prompt anterior', next: 'Prompt siguiente', label: 'Navegación de prompts' },
      fr: { prev: 'Prompt précédent', next: 'Prompt suivant', label: 'Navigation des prompts' },
      de: { prev: 'Vorheriger Prompt', next: 'Nächster Prompt', label: 'Prompt-Navigation' },
      ru: { prev: 'Предыдущий запрос', next: 'Следующий запрос', label: 'Навигация по запросам' },
      pt: { prev: 'Prompt anterior', next: 'Próximo prompt', label: 'Navegação de prompts' },
    }

    const STYLE = `
.bjp-stack{position:fixed;z-index:60;display:flex;flex-direction:column;gap:6px;pointer-events:none}
.bjp-btn{pointer-events:auto;box-sizing:border-box;width:${BUTTON_PX}px;height:${BUTTON_PX}px;display:flex;align-items:center;justify-content:center;padding:0;margin:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color .12s ease,color .12s ease}
.bjp-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.bjp-btn:active:not(:disabled){background:var(--dsw-alias-bg-layer-1)}
.bjp-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.bjp-btn:disabled{color:var(--dsw-alias-state-idle-primary);opacity:.45;cursor:default}
@media (prefers-reduced-motion: reduce){.bjp-btn{transition:none}}
`

    // ---------------------------------------------------------------- adapter

    /** The one visible conversation, or null (other panel, no session, narrow). */
    function visibleChat() {
      const roots = document.querySelectorAll('[data-conversation-region="chat"]')
      for (let index = 0; index < roots.length; index += 1) {
        const root = roots[index]
        const scroller = root.querySelector('[data-conversation-scroll]')
        if (scroller === null) continue
        const rect = scroller.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) continue
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) continue
        return { root, scroller }
      }
      return null
    }

    /** The turn rail's frame, used only as a docking anchor. */
    function railOf(root) {
      const mark = root.querySelector('button[data-index]')
      if (mark === null) return null
      const nav = mark.closest('nav')
      if (nav === null) return null
      const rect = nav.getBoundingClientRect()
      return rect.width < 1 || rect.height < 1 ? null : nav
    }

    /** Top-level durable user rows, in transcript order. */
    function promptRows(scroller) {
      const rows = []
      const all = scroller.querySelectorAll('[data-chat-flow-kind="user"]')
      for (let index = 0; index < all.length; index += 1) {
        const row = all[index]
        if (row.closest('[hidden]') !== null) continue
        if (row.closest('[data-conversation-region="composer"]') !== null) continue
        let nested = false
        let parent = row.parentElement
        while (parent !== null && parent !== scroller) {
          if (parent.hasAttribute('data-chat-flow-kind')) { nested = true; break }
          parent = parent.parentElement
        }
        if (!nested) rows.push(row)
      }
      return rows
    }

    /**
     * Reading-line neighbours.
     * `prev` is the row strictly at or above the line (a row sitting exactly on
     * the line means "already here", so it is excluded and the next press moves
     * one further up); `next` is the row at or slightly above the line.
     */
    function pick(scroller, rows, rootRect) {
      const line = scroller.scrollTop + OFFSET_PX
      let prev = -1
      let next = -1
      for (let index = 0; index < rows.length; index += 1) {
        const top = rows[index].getBoundingClientRect().top - rootRect.top + scroller.scrollTop
        if (top <= line - 8) prev = index
        if (top <= line + 4) next = index
      }
      return { prev, next }
    }

    function scrollRowToTop(scroller, row, behavior) {
      const scrollerRect = scroller.getBoundingClientRect()
      const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
      const raw = row.getBoundingClientRect().top - scrollerRect.top + scroller.scrollTop - OFFSET_PX
      scroller.scrollTo({ top: Math.min(max, Math.max(0, raw)), behavior })
    }

    /** Dock geometry plus button states; null means "show nothing". */
    function measure() {
      const chat = visibleChat()
      if (chat === null) return null
      const { root, scroller } = chat
      const rows = promptRows(scroller)
      if (rows.length === 0) return null
      const scrollerRect = scroller.getBoundingClientRect()
      if (rows[0].getBoundingClientRect().left - scrollerRect.left < MIN_GUTTER_PX) return null
      const composer = root.querySelector('[data-conversation-region="composer"]')
      const composerRect = composer === null ? null : composer.getBoundingClientRect()
      const bandTop = scrollerRect.top
      const bandBottom = composerRect !== null && composerRect.height > 0 ? composerRect.top : scrollerRect.bottom
      if (bandBottom - bandTop < STACK_HEIGHT_PX + 16) return null

      const rail = railOf(root)
      let left
      let top
      if (rail !== null) {
        const railRect = rail.getBoundingClientRect()
        left = railRect.left
        top = railRect.top - GAP_PX - STACK_HEIGHT_PX
        if (top < bandTop + 4) {
          top = railRect.bottom + GAP_PX
          if (top + STACK_HEIGHT_PX > bandBottom - 4) return null
        }
      } else {
        left = scrollerRect.left + 12
        top = bandTop + (bandBottom - bandTop - STACK_HEIGHT_PX) / 2
      }

      const { prev, next } = pick(scroller, rows, scrollerRect)
      const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
      const canUp = prev >= 0
      const canDown = next + 1 < rows.length || scroller.scrollTop < max - 4
      if (!canUp && !canDown) return null
      return { left: Math.round(left), top: Math.round(top), canUp, canDown }
    }

    function go(smooth, direction) {
      const chat = visibleChat()
      if (chat === null) return
      const { scroller } = chat
      const rows = promptRows(scroller)
      if (rows.length === 0) return
      const { prev, next } = pick(scroller, rows, scroller.getBoundingClientRect())
      const behavior = smooth ? 'smooth' : 'auto'
      if (direction < 0) {
        if (prev < 0) return
        scrollRowToTop(scroller, rows[prev], behavior)
        return
      }
      const target = next + 1
      if (target < rows.length) scrollRowToTop(scroller, rows[target], behavior)
      else scroller.scrollTo({ top: scroller.scrollHeight, behavior })
    }

    function arrow(up) {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': true, focusable: false,
      }, h('path', {
        d: up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6',
        stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
      }))
    }

    // -------------------------------------------------------------- component

    function createControls(t, ctx) {
      function Controls() {
        const [layout, setLayout] = useState(null)
        const [, bumpLocale] = React.useReducer(value => value + 1, 0)
        useEffect(() => ctx.locale.subscribe(bumpLocale), [])
        useEffect(() => {
          let cancelled = false
          let lastSignature = 'none'
          let bound = null
          let observer = null
          const run = () => {
            if (cancelled) return
            let next = null
            try {
              next = measure()
            } catch {
              next = null
            }
            const signature = next === null
              ? 'none'
              : `${next.left},${next.top},${next.canUp ? 1 : 0}${next.canDown ? 1 : 0}`
            if (signature === lastSignature) return
            lastSignature = signature
            setLayout(next)
          }
          const bind = () => {
            const chat = visibleChat()
            const next = chat === null ? null : chat.scroller
            if (next === bound) return
            if (observer !== null) { observer.disconnect(); observer = null }
            if (bound !== null) bound.removeEventListener('scroll', run)
            bound = next
            if (bound === null) return
            bound.addEventListener('scroll', run, { passive: true })
            if (typeof ResizeObserver === 'function') {
              observer = new ResizeObserver(run)
              observer.observe(bound)
            }
          }
          const tick = () => { bind(); run() }
          tick()
          const interval = window.setInterval(tick, SYNC_MS)
          window.addEventListener('resize', tick)
          return () => {
            cancelled = true
            window.clearInterval(interval)
            window.removeEventListener('resize', tick)
            if (observer !== null) observer.disconnect()
            if (bound !== null) bound.removeEventListener('scroll', run)
          }
        }, [])
        if (layout === null) return null
        const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
        const smooth = !reduceMotion
        return h(React.Fragment, null,
          h('style', { key: 'style' }, STYLE),
          h('div', {
            key: 'stack',
            className: 'bjp-stack',
            'data-bjp-stack': '',
            style: { left: `${layout.left}px`, top: `${layout.top}px` },
          },
          h('button', {
            key: 'prev',
            type: 'button',
            className: 'bjp-btn',
            'data-bjp-btn': 'prev',
            disabled: !layout.canUp,
            'aria-label': t('prev'),
            title: t('prev'),
            onClick: () => { go(smooth, -1) },
          }, arrow(true)),
          h('button', {
            key: 'next',
            type: 'button',
            className: 'bjp-btn',
            'data-bjp-btn': 'next',
            disabled: !layout.canDown,
            'aria-label': t('next'),
            title: t('next'),
            onClick: () => { go(smooth, 1) },
          }, arrow(false))),
        )
      }
      return Controls
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'better-jump-to-prompt: dictionaries')
        const t = ctx.locale.bind(NS)
        const Controls = createControls(t, ctx)
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'better-jump-to-prompt',
          order: 50,
          label: () => t('label'),
        }, Controls))
      },
    }
  },
})
