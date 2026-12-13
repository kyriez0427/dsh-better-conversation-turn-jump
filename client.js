/**
 * better-jump-to-prompt — Client half.
 *
 * Docks a compact prev/next pair just above the host's turn rail and walks the
 * reader between their own prompts. The host exposes no "scroll to message"
 * API, so the row geometry comes from the rendered contract
 * (`data-conversation-scroll`, `data-chat-flow-kind`, `data-chat-node-key`,
 * `data-chat-history`); every such read is confined to this file and every
 * failure degrades to "render nothing".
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
    /** Gap between a button and the rail's end; the host reserves 32px per end. */
    const EDGE_GAP_PX = 4
    /** Gap between the two buttons in the no-rail fallback. */
    const STACK_GAP_PX = 6
    const BUTTON_PX = 28
    const STACK_HEIGHT_PX = BUTTON_PX * 2 + 6
    /**
     * The host rail's ticks are left-anchored inside its 28px column:
     * `.mark::before { left: 0; width: 20px; transform-origin: left center }`.
     * A resting tick is scaled to 12px (`scaleX(0.6)`) and only the current
     * turn's tick grows to the full 20px, so the caps are drawn 14px wide and
     * flush with the tick's left edge to read as the same ladder.
     */
    const ICON_PX = 14
    /** Minimum left gutter that can hold the 28px column without touching text. */
    const MIN_GUTTER_PX = 44
    /** Without a rail, require room for the host's own rail to have existed. */
    const FALLBACK_GUTTER_PX = 52
    const SYNC_MS = 300
    /** Movement below this is not worth a button press. */
    const MIN_STEP_PX = 4

    const DICTS = {
      en: {
        prev: 'Previous prompt', next: 'Next prompt', bottom: 'Go to latest', load: 'Load earlier prompts',
        noPrev: 'No earlier prompt', noNext: 'Already at the latest', label: 'Prompt navigation',
      },
      zh: {
        prev: '上一条提问', next: '下一条提问', bottom: '回到最新', load: '加载更早的提问',
        noPrev: '没有更早的提问', noNext: '已经在最新', label: '提问跳转',
      },
      ja: {
        prev: '前のプロンプト', next: '次のプロンプト', bottom: '最新へ', load: '以前のプロンプトを読み込む',
        noPrev: 'これより前はありません', noNext: 'すでに最新です', label: 'プロンプト移動',
      },
      es: {
        prev: 'Prompt anterior', next: 'Prompt siguiente', bottom: 'Ir a lo más reciente', load: 'Cargar prompts anteriores',
        noPrev: 'No hay prompt anterior', noNext: 'Ya estás en lo más reciente', label: 'Navegación de prompts',
      },
      fr: {
        prev: 'Prompt précédent', next: 'Prompt suivant', bottom: 'Aller au plus récent', load: 'Charger les prompts précédents',
        noPrev: 'Aucun prompt précédent', noNext: 'Déjà au plus récent', label: 'Navigation des prompts',
      },
      de: {
        prev: 'Vorheriger Prompt', next: 'Nächster Prompt', bottom: 'Zum Neuesten', load: 'Frühere Prompts laden',
        noPrev: 'Kein früherer Prompt', noNext: 'Bereits am neuesten', label: 'Prompt-Navigation',
      },
      ru: {
        prev: 'Предыдущий запрос', next: 'Следующий запрос', bottom: 'К последнему', load: 'Загрузить предыдущие запросы',
        noPrev: 'Предыдущих запросов нет', noNext: 'Уже последний', label: 'Навигация по запросам',
      },
      pt: {
        prev: 'Prompt anterior', next: 'Próximo prompt', bottom: 'Ir para o mais recente', load: 'Carregar prompts anteriores',
        noPrev: 'Nenhum prompt anterior', noNext: 'Já está no mais recente', label: 'Navegação de prompts',
      },
    }

    const STYLE = `
.bjp-layer{position:fixed;inset:0;z-index:60;pointer-events:none}
.bjp-btn{position:absolute;pointer-events:auto;box-sizing:border-box;width:${BUTTON_PX}px;height:${BUTTON_PX}px;display:flex;align-items:center;justify-content:center;padding:0;margin:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color .12s ease,color .12s ease}
.bjp-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.bjp-btn:active:not(:disabled){background:var(--dsw-alias-bg-layer-1)}
.bjp-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.bjp-btn:disabled{color:var(--dsw-alias-state-idle-primary);opacity:.45;cursor:default}
@media (prefers-reduced-motion: reduce){.bjp-btn{transition:none}}
`

    let warnedContract = false
    function warnContractOnce() {
      if (warnedContract) return
      warnedContract = true
      console.warn('[better-jump-to-prompt] unsupported DOM contract: no [data-chat-flow] in the chat scrollport')
    }

    // ---------------------------------------------------------------- adapter

    /** The one visible conversation, or null (other panel, no session, narrow). */
    function visibleChat() {
      let fallback = null
      const roots = document.querySelectorAll('[data-conversation-region="chat"]')
      for (let index = 0; index < roots.length; index += 1) {
        const root = roots[index]
        const scroller = root.querySelector('[data-conversation-scroll]')
        if (scroller === null) continue
        const rect = scroller.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) continue
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) continue
        // A side-panel conversation can be mounted beside the main one: the
        // main column wins whenever it is on screen.
        if (root.getAttribute('data-conversation-variant') === 'main') return { root, scroller }
        if (fallback === null || rect.width > fallback.width) fallback = { root, scroller, width: rect.width }
      }
      return fallback === null ? null : { root: fallback.root, scroller: fallback.scroller }
    }

    /** The turn rail's frame, used only as a docking anchor. */
    function railOf(root) {
      const scroller = root.querySelector('[data-conversation-scroll]')
      const flow = scroller === null ? null : scroller.querySelector('[data-chat-flow]')
      const navs = root.querySelectorAll('nav')
      for (let index = 0; index < navs.length; index += 1) {
        const nav = navs[index]
        if (nav.querySelector('button[data-index]') === null) continue
        // The rail is a sibling of the transcript, never part of it.
        if (flow !== null && flow.contains(nav)) continue
        const rect = nav.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) continue
        return nav
      }
      return null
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

    /** Whether the transcript still has an earlier page the host can load. */
    function canLoadEarlier(root) {
      return root.querySelector('[data-chat-history] button:not([disabled])') !== null
    }

    /**
     * Reading-line neighbours.
     * `prev` excludes a row sitting on the line (that one is where the reader
     * already stands, so the next press moves one further up); `next` includes
     * it, so one press moves the reader forward.
     */
    function resolve(scroller, rows, root) {
      const line = scroller.scrollTop + OFFSET_PX
      let prev = -1
      let next = -1
      for (let index = 0; index < rows.length; index += 1) {
        const top = rows[index].getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
        if (top <= line - 8) prev = index
        if (top <= line + 4) next = index
      }
      return { prev, next, canLoad: canLoadEarlier(root) }
    }

    function scrollLimit(scroller) {
      return Math.max(0, scroller.scrollHeight - scroller.clientHeight)
    }

    function targetTop(scroller, row, limit) {
      const raw = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - OFFSET_PX
      return Math.min(limit, Math.max(0, raw))
    }

    /** Dock geometry plus button states; null means "show nothing". */
    function measure() {
      const chat = visibleChat()
      if (chat === null) return null
      const { root, scroller } = chat
      const flow = scroller.querySelector('[data-chat-flow]')
      if (flow === null && scroller.scrollHeight > 0) { warnContractOnce(); return null }
      const rows = promptRows(scroller)
      if (rows.length === 0) return null

      const scrollerRect = scroller.getBoundingClientRect()
      const gutter = rows[0].getBoundingClientRect().left - scrollerRect.left
      if (gutter < MIN_GUTTER_PX) return null
      const rail = railOf(root)
      // Without a rail the host has hidden its own column (narrow layout), so
      // only a genuinely wide gutter keeps a deliberate one-turn fallback.
      if (rail === null && gutter < FALLBACK_GUTTER_PX) return null

      const composer = root.querySelector('[data-conversation-region="composer"]')
      const composerRect = composer === null ? null : composer.getBoundingClientRect()
      const bandTop = scrollerRect.top
      const bandBottom = composerRect !== null && composerRect.height > 0 ? composerRect.top : scrollerRect.bottom
      if (bandBottom - bandTop < STACK_HEIGHT_PX + 16) return null

      // The buttons cap the rail's two ends, so the ladder reads as one control.
      // The host caps the rail at `band - 64`, which reserves 32px per end:
      // a 28px button plus this gap always fits at the extreme.
      let left
      let upTop
      let downTop
      if (rail !== null) {
        const railRect = rail.getBoundingClientRect()
        // Flush with the resting tick's left edge, not the wider rail column.
        left = railRect.left - (BUTTON_PX - ICON_PX) / 2
        // Measure the two gaps against the tick rows themselves: the rail
        // column carries a 1px inset at each end, and anything else asymmetric
        // there would show up as one arrow sitting closer than the other.
        let railTop = railRect.top
        let railBottom = railRect.bottom
        const inner = rail.firstElementChild
        const scrollable = inner !== null && inner.scrollHeight > inner.clientHeight + 1
        const marks = rail.querySelectorAll('button[data-index]')
        if (!scrollable && marks.length > 0) {
          railTop = marks[0].getBoundingClientRect().top
          railBottom = marks[marks.length - 1].getBoundingClientRect().bottom
        }
        upTop = railTop - EDGE_GAP_PX - BUTTON_PX
        downTop = railBottom + EDGE_GAP_PX
      } else {
        // No rail to cap: keep the deliberate one-turn fallback as a centred pair.
        left = scrollerRect.left + 12 - (BUTTON_PX - ICON_PX) / 2
        upTop = bandTop + (bandBottom - bandTop - STACK_HEIGHT_PX) / 2
        downTop = upTop + BUTTON_PX + STACK_GAP_PX
      }
      upTop = Math.max(bandTop + 2, upTop)
      downTop = Math.min(bandBottom - 2 - BUTTON_PX, downTop)
      if (upTop + BUTTON_PX > downTop - 2) return null

      const { prev, next, canLoad } = resolve(scroller, rows, root)
      const limit = scrollLimit(scroller)
      const nextIndex = next + 1
      const upTarget = prev >= 0 ? targetTop(scroller, rows[prev], limit) : null
      const downTarget = nextIndex < rows.length ? targetTop(scroller, rows[nextIndex], limit) : limit
      const canUp = upTarget !== null ? upTarget < scroller.scrollTop - MIN_STEP_PX : canLoad
      const canDown = downTarget > scroller.scrollTop + MIN_STEP_PX
      if (!canUp && !canDown) return null
      return {
        left: Math.round(left),
        upTop: Math.round(upTop),
        downTop: Math.round(downTop),
        canUp,
        canDown,
        upLoad: upTarget === null,
        downBottom: nextIndex >= rows.length,
      }
    }

    function go(smooth, direction) {
      const chat = visibleChat()
      if (chat === null) return
      const { root, scroller } = chat
      const rows = promptRows(scroller)
      if (rows.length === 0) return
      const { prev, next, canLoad } = resolve(scroller, rows, root)
      const behavior = smooth ? 'smooth' : 'auto'
      const limit = scrollLimit(scroller)
      if (direction < 0) {
        if (prev >= 0) {
          scroller.scrollTo({ top: targetTop(scroller, rows[prev], limit), behavior })
        } else if (canLoad) {
          // The host pages history in when the transcript reaches its top.
          scroller.scrollTo({ top: 0, behavior })
        }
        return
      }
      const nextIndex = next + 1
      if (nextIndex < rows.length) scroller.scrollTo({ top: targetTop(scroller, rows[nextIndex], limit), behavior })
      else scroller.scrollTo({ top: scroller.scrollHeight, behavior })
    }

    function arrow(up) {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': true, focusable: false,
      }, h('path', {
        // Rounded apex: the two arms meet through a small quadratic fillet and
        // the stroke is heavier than a hairline, so the caps read as soft
        // chevrons instead of sharp Vs. Both paths mirror about the box centre
        // so the caps sit at exactly the same distance from their tick.
        d: up
          ? 'M2.8 15.6 L10.6 8.6 Q12 7.4 13.4 8.6 L21.2 15.6'
          : 'M2.8 7.4 L10.6 14.4 Q12 15.6 13.4 14.4 L21.2 7.4',
        stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round',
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
          let frame = 0
          let lastSignature = 'none'
          let bound = { scroller: null, rail: null, composer: null }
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
              : `${next.left},${next.upTop},${next.downTop},${next.canUp ? 1 : 0}${next.canDown ? 1 : 0}${next.upLoad ? 1 : 0}${next.downBottom ? 1 : 0}`
            if (signature === lastSignature) return
            lastSignature = signature
            setLayout(next)
          }
          const schedule = () => {
            if (frame !== 0) return
            frame = window.requestAnimationFrame(() => {
              frame = 0
              run()
            })
          }
          const bind = () => {
            const chat = visibleChat()
            const scroller = chat === null ? null : chat.scroller
            const rail = chat === null ? null : railOf(chat.root)
            const composer = chat === null ? null : chat.root.querySelector('[data-conversation-region="composer"]')
            if (scroller === bound.scroller && rail === bound.rail && composer === bound.composer) return
            if (observer !== null) { observer.disconnect(); observer = null }
            if (bound.scroller !== null) bound.scroller.removeEventListener('scroll', schedule)
            bound = { scroller, rail, composer }
            if (scroller === null) return
            scroller.addEventListener('scroll', schedule, { passive: true })
            if (typeof ResizeObserver === 'function') {
              observer = new ResizeObserver(schedule)
              const targets = [scroller, rail, composer]
              for (let index = 0; index < targets.length; index += 1) {
                if (targets[index] !== null) observer.observe(targets[index])
              }
            }
          }
          const tick = () => {
            if (document.hidden) return
            bind()
            run()
          }
          tick()
          const interval = window.setInterval(tick, SYNC_MS)
          window.addEventListener('resize', schedule)
          return () => {
            cancelled = true
            if (frame !== 0) window.cancelAnimationFrame(frame)
            window.clearInterval(interval)
            window.removeEventListener('resize', schedule)
            if (observer !== null) observer.disconnect()
            if (bound.scroller !== null) bound.scroller.removeEventListener('scroll', schedule)
          }
        }, [])
        if (layout === null) return null
        const smooth = !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
        const upLabel = !layout.canUp ? t('noPrev') : layout.upLoad ? t('load') : t('prev')
        const downLabel = !layout.canDown ? t('noNext') : layout.downBottom ? t('bottom') : t('next')
        return h(React.Fragment, null,
          h('style', { key: 'style' }, STYLE),
          h('div', {
            key: 'layer',
            className: 'bjp-layer',
            'data-bjp-layer': '',
            role: 'group',
            'aria-label': t('label'),
          },
          h('button', {
            key: 'prev',
            type: 'button',
            className: 'bjp-btn',
            'data-bjp-btn': 'prev',
            style: { left: `${layout.left}px`, top: `${layout.upTop}px` },
            disabled: !layout.canUp,
            'aria-label': upLabel,
            title: upLabel,
            onClick: () => { go(smooth, -1) },
          }, arrow(true)),
          h('button', {
            key: 'next',
            type: 'button',
            className: 'bjp-btn',
            'data-bjp-btn': 'next',
            style: { left: `${layout.left}px`, top: `${layout.downTop}px` },
            disabled: !layout.canDown,
            'aria-label': downLabel,
            title: downLabel,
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
