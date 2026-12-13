/**
 * dsh-better-conversation-turn-jump — Client half.
 *
 * Caps the host's turn rail with prev/next prompt buttons and walks the reader
 * between their own prompts. The host exposes no "scroll to message" API, so
 * row geometry comes from the rendered contract (`data-conversation-scroll`,
 * `data-chat-flow`, `data-chat-flow-kind`, `data-chat-history`). Every such
 * read is confined to this file, and every failure degrades to "render
 * nothing" rather than breaking the page.
 *
 * Extension points, in the order a change usually touches them:
 * - `SEL` — every host marker, so porting to a new DSH release is one edit.
 * - constants below — gaps, sizes, wheel feel, sync interval.
 * - `go()` — the only action surface; a shortcut or menu item just calls it.
 * - `measure()` — decides where the caps dock and when they hide.
 * - `DICTS` — one entry per locale; unknown locales fall back to English.
 */
window.__ModuleLoader__.load({
  id: 'dsh-better-conversation-turn-jump',
  factory(require) {
    const React = require('react')
    const { useEffect, useRef, useState } = React
    const h = React.createElement

    const NS = 'dsh-better-conversation-turn-jump'
    /** Top gap the host's own turn jump uses (`scrollToTurn` aligns at 24px). */
    const OFFSET_PX = 24
    /** Gap between a cap and the rail end; the host reserves 32px per end. */
    const EDGE_GAP_PX = 4
    /** Gap between the two caps in the no-rail fallback. */
    const STACK_GAP_PX = 6
    const BUTTON_PX = 28
    const STACK_HEIGHT_PX = BUTTON_PX * 2 + STACK_GAP_PX
    /**
     * The host rail's ticks are left-anchored inside its 28px column
     * (`.mark::before { left: 0; width: 20px; transform-origin: left center }`).
     * A resting tick renders 12px wide and only the current turn's grows to
     * 20px, so a 14px cap flush with that left edge reads as part of the ladder.
     */
    const ICON_PX = 14
    /** Left gutter needed for the 28px button column to clear the transcript. */
    const MIN_GUTTER_PX = 44
    /** Without a rail, the gutter must be wide enough for the host's own rail. */
    const FALLBACK_GUTTER_PX = 52
    const SYNC_MS = 300
    /** A move smaller than this is not worth a button press. */
    const MIN_STEP_PX = 4
    /**
     * Wheel travel that counts as one step. Must stay at or below the smallest
     * per-notch delta a real device reports: Chromium on macOS reports about
     * 4px per mouse-notch, Windows about 100px, and line-mode wheels arrive
     * normalized to 16px per line. A larger threshold would make a macOS mouse
     * need several notches per step.
     */
    const WHEEL_STEP_PX = 4
    /** Silence that ends a wheel gesture, so trackpad inertia cannot chain steps. */
    const WHEEL_QUIET_MS = 30

    /**
     * Every host marker this plugin reads, in one place: a DSH release that
     * renames one of them is a change here, not a hunt through the file.
     */
    const SEL = {
      chat: '[data-conversation-region="chat"]',
      mainVariant: '[data-conversation-variant="main"]',
      scroller: '[data-conversation-scroll]',
      flow: '[data-chat-flow]',
      userRow: '[data-chat-flow-kind="user"]',
      composer: '[data-conversation-region="composer"]',
      history: '[data-chat-history]',
      mark: 'button[data-index]',
      rail: 'nav',
      hidden: '[hidden]',
    }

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
.bjp-layer{position:fixed;left:0;top:0;width:0;height:0;z-index:60;pointer-events:none}
.bjp-btn{position:absolute;pointer-events:auto;box-sizing:border-box;width:${BUTTON_PX}px;height:${BUTTON_PX}px;display:flex;align-items:center;justify-content:center;padding:0;margin:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color .12s ease,color .12s ease}
.bjp-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.bjp-btn:active:not(:disabled){background:var(--dsw-alias-bg-layer-1)}
.bjp-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.bjp-btn:disabled{color:var(--dsw-alias-state-idle-primary);opacity:.45;cursor:default}
@media (prefers-reduced-motion: reduce){.bjp-btn{transition:none}}
`
    const STYLE_ELEMENT = h('style', { key: 'style' }, STYLE)

    let warnedContract = false
    let warnedMeasure = false
    function warnContractOnce() {
      if (warnedContract) return
      warnedContract = true
      console.warn('[dsh-better-conversation-turn-jump] unsupported DOM contract: no [data-chat-flow] in the chat scrollport')
    }
    /** Report the first unexpected failure once, then stay quiet and hidden. */
    function warnMeasureOnce(error) {
      if (warnedMeasure) return
      warnedMeasure = true
      console.warn('[dsh-better-conversation-turn-jump] measurement failed; the buttons stay hidden', error)
    }

    // ---------------------------------------------------------------- adapter

    /** The visible conversation (the main one wins over a side panel), or null. */
    function visibleChat() {
      let fallback = null
      const roots = document.querySelectorAll(SEL.chat)
      for (let index = 0; index < roots.length; index += 1) {
        const root = roots[index]
        const scroller = root.querySelector(SEL.scroller)
        if (scroller === null) continue
        const rect = scroller.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) continue
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) continue
        if (root.matches(SEL.mainVariant)) return { root, scroller }
        if (fallback === null || rect.width > fallback.width) fallback = { root, scroller, width: rect.width }
      }
      return fallback === null ? null : { root: fallback.root, scroller: fallback.scroller }
    }

    /** The turn rail's frame, used only as a docking anchor. */
    function railOf(root) {
      const scroller = root.querySelector(SEL.scroller)
      const flow = scroller === null ? null : scroller.querySelector(SEL.flow)
      const navs = root.querySelectorAll(SEL.rail)
      for (let index = 0; index < navs.length; index += 1) {
        const nav = navs[index]
        if (nav.querySelector(SEL.mark) === null) continue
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
      const all = scroller.querySelectorAll(SEL.userRow)
      for (let index = 0; index < all.length; index += 1) {
        const row = all[index]
        if (row.closest(SEL.hidden) !== null) continue
        if (row.closest(SEL.composer) !== null) continue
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
      return root.querySelector(`${SEL.history} button:not([disabled])`) !== null
    }

    /** The rail's docking box, measured against the ticks themselves. */
    function railAnchor(rail) {
      const rect = rail.getBoundingClientRect()
      const inner = rail.firstElementChild
      // A capped rail scrolls its ticks, so only the mounted window is on show:
      // there the column's outer box is the real end.
      const scrollable = inner !== null && inner.scrollHeight > inner.clientHeight + 1
      if (!scrollable) {
        const marks = rail.querySelectorAll(SEL.mark)
        if (marks.length > 0) {
          return {
            left: rect.left,
            top: marks[0].getBoundingClientRect().top,
            bottom: marks[marks.length - 1].getBoundingClientRect().bottom,
          }
        }
      }
      return { left: rect.left, top: rect.top, bottom: rect.bottom }
    }

    /**
     * Resolve the reading position and both jump targets once, so rendering and
     * clicking can never disagree about where "previous" and "next" point.
     * `prev` skips a row sitting exactly on the line (the reader stands there);
     * `next` includes it (one press moves forward).
     * @returns the plan, or null when the transcript holds no prompt.
     */
    function plan(chat) {
      const { root, scroller } = chat
      const rows = promptRows(scroller)
      if (rows.length === 0) return null
      const rect = scroller.getBoundingClientRect()
      const scrollTop = scroller.scrollTop
      const line = scrollTop + OFFSET_PX
      const limit = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
      const topOf = index => rows[index].getBoundingClientRect().top - rect.top + scrollTop
      // Rows are in document order, so their tops increase monotonically.
      const lastAtOrAbove = threshold => {
        let low = 0
        let high = rows.length
        while (low < high) {
          const middle = (low + high) >> 1
          if (topOf(middle) <= threshold) low = middle + 1
          else high = middle
        }
        return low - 1
      }
      const clamp = value => Math.min(limit, Math.max(0, value))
      const prev = lastAtOrAbove(line - 8)
      const nextIndex = lastAtOrAbove(line + 4) + 1
      const prevTarget = prev >= 0 ? clamp(topOf(prev) - OFFSET_PX) : null
      const nextTarget = nextIndex < rows.length ? clamp(topOf(nextIndex) - OFFSET_PX) : limit
      // Only the "nothing above" case can fall back to loading history.
      const canLoad = prevTarget === null ? canLoadEarlier(root) : false
      return {
        scroller,
        rows,
        rect,
        scrollTop,
        limit,
        prevTarget,
        nextIndex,
        nextTarget,
        canLoad,
        // Scrolling to the top of a transcript already at the top moves
        // nothing, so a pending "load earlier" is not a usable direction.
        canUp: prevTarget !== null ? prevTarget < scrollTop - MIN_STEP_PX : canLoad && scrollTop > 1,
        canDown: nextTarget > scrollTop + MIN_STEP_PX,
      }
    }

    /** Dock geometry plus button states; null means "show nothing". */
    function measure(chat) {
      const context = chat === undefined ? visibleChat() : chat
      if (context === null) return null
      const { root, scroller } = context
      if (scroller.querySelector(SEL.flow) === null) {
        if (scroller.scrollHeight > 0) warnContractOnce()
        return null
      }
      const state = plan(context)
      if (state === null) return null
      const gutter = state.rows[0].getBoundingClientRect().left - state.rect.left
      if (gutter < MIN_GUTTER_PX) return null
      const rail = railOf(root)
      // Without a rail the host has hidden its own column (narrow layout), so
      // only a genuinely wide gutter keeps a deliberate one-turn fallback.
      if (rail === null && gutter < FALLBACK_GUTTER_PX) return null

      const composer = root.querySelector(SEL.composer)
      const composerRect = composer === null ? null : composer.getBoundingClientRect()
      const bandTop = state.rect.top
      const bandBottom = composerRect !== null && composerRect.height > 0 ? composerRect.top : state.rect.bottom
      if (bandBottom - bandTop < STACK_HEIGHT_PX + 16) return null

      let left
      let upTop
      let downTop
      if (rail !== null) {
        const anchor = railAnchor(rail)
        left = anchor.left - (BUTTON_PX - ICON_PX) / 2
        upTop = anchor.top - EDGE_GAP_PX - BUTTON_PX
        downTop = anchor.bottom + EDGE_GAP_PX
      } else {
        // No rail to cap: keep the deliberate one-turn fallback as a centred pair.
        left = state.rect.left + 12 - (BUTTON_PX - ICON_PX) / 2
        upTop = bandTop + (bandBottom - bandTop - STACK_HEIGHT_PX) / 2
        downTop = upTop + BUTTON_PX + STACK_GAP_PX
      }
      upTop = Math.max(bandTop + 2, upTop)
      downTop = Math.min(bandBottom - 2 - BUTTON_PX, downTop)
      if (upTop + BUTTON_PX > downTop - 2) return null
      if (!state.canUp && !state.canDown) return null

      return {
        left,
        upTop,
        downTop,
        canUp: state.canUp,
        canDown: state.canDown,
        upLoad: state.prevTarget === null,
        downBottom: state.nextIndex >= state.rows.length,
      }
    }

    function go(smooth, direction) {
      const chat = visibleChat()
      if (chat === null) return
      const state = plan(chat)
      if (state === null) return
      const behavior = smooth ? 'smooth' : 'auto'
      const { scroller } = state
      if (direction < 0) {
        if (state.prevTarget !== null) scroller.scrollTo({ top: state.prevTarget, behavior })
        else if (state.canLoad) scroller.scrollTo({ top: 0, behavior })
        return
      }
      const atEnd = state.nextIndex >= state.rows.length
      scroller.scrollTo({ top: atEnd ? scroller.scrollHeight : state.nextTarget, behavior })
    }

    function arrow(up) {
      return h('svg', {
        width: ICON_PX, height: ICON_PX, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': true, focusable: false,
      }, h('path', {
        // Rounded apex: the arms meet through a small quadratic fillet and the
        // stroke is heavier than a hairline, so the caps read as soft chevrons
        // instead of sharp Vs. Both paths mirror about the box centre.
        d: up
          ? 'M2.8 15.6 L10.6 8.6 Q12 7.4 13.4 8.6 L21.2 15.6'
          : 'M2.8 7.4 L10.6 14.4 Q12 15.6 13.4 14.4 L21.2 7.4',
        stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round',
      }))
    }

    function prefersReducedMotion() {
      return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    }

    /**
     * One wheel gesture yields at most one step, so a trackpad flick cannot
     * jump several prompts while it coasts. A gesture is considered finished —
     * and the next one starts — on silence, on a direction change, or on a
     * sudden speed increase: inertial coasting only ever slows down, so a
     * bigger event than the last one means a new push.
     * @param latch - accumulated travel, fired flag, last event time, and the
     *   previous event's sign and magnitude.
     * @param deltaY - this event's vertical travel.
     * @param now - event time in milliseconds.
     * @returns the next latch and the step to take (-1, 0 or 1).
     */
    function wheelStep(latch, deltaY, now) {
      const magnitude = Math.abs(deltaY)
      const fresh = now - latch.lastAt > WHEEL_QUIET_MS
        || (latch.lastDelta !== 0 && (deltaY > 0) !== (latch.lastDelta > 0))
        || (magnitude >= 3 && magnitude > latch.lastMagnitude * 1.6)
      const accumulated = fresh ? 0 : latch.accumulated
      const fired = fresh ? false : latch.fired
      const next = { accumulated, fired, lastAt: now, lastDelta: deltaY, lastMagnitude: magnitude }
      if (fired) return { next, direction: 0 }
      const total = accumulated + deltaY
      if (Math.abs(total) < WHEEL_STEP_PX) return { next: { ...next, accumulated: total }, direction: 0 }
      return { next: { ...next, accumulated: 0, fired: true }, direction: total > 0 ? 1 : -1 }
    }

    // -------------------------------------------------------------- component

    /** Sub-pixel geometry only re-renders when the rounded box or a state flips. */
    function signatureOf(layout) {
      if (layout === null) return 'none'
      const { left, upTop, downTop, canUp, canDown, upLoad, downBottom } = layout
      return `${Math.round(left)},${Math.round(upTop)},${Math.round(downTop)},`
        + `${canUp ? 1 : 0}${canDown ? 1 : 0}${upLoad ? 1 : 0}${downBottom ? 1 : 0}`
    }

    function createControls(t, ctx) {
      function Controls() {
        const [layout, setLayout] = useState(null)
        const visibleRef = useRef(false)
        const [, bumpLocale] = React.useReducer(value => value + 1, 0)
        useEffect(() => ctx.locale.subscribe(bumpLocale), [])
        useEffect(() => {
          let cancelled = false
          let frame = 0
          let lastSignature = 'none'
          let bound = { scroller: null, rail: null, composer: null }
          let observer = null
          const run = chat => {
            if (cancelled) return
            let next = null
            try {
              next = measure(chat)
            } catch (error) {
              warnMeasureOnce(error)
              next = null
            }
            const signature = signatureOf(next)
            visibleRef.current = next !== null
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
            const composer = chat === null ? null : chat.root.querySelector(SEL.composer)
            if (scroller === bound.scroller && rail === bound.rail && composer === bound.composer) return chat
            if (observer !== null) { observer.disconnect(); observer = null }
            if (bound.scroller !== null) bound.scroller.removeEventListener('scroll', schedule)
            bound = { scroller, rail, composer }
            if (scroller === null) return chat
            scroller.addEventListener('scroll', schedule, { passive: true })
            if (typeof ResizeObserver === 'function') {
              observer = new ResizeObserver(schedule)
              observer.observe(scroller)
              if (rail !== null) observer.observe(rail)
              if (composer !== null) observer.observe(composer)
            }
            return chat
          }
          const tick = () => {
            if (document.hidden) return
            run(bind())
          }
          // Wheel over the rail jumps one prompt per gesture; the listener is
          // non-passive because handling the gesture must also stop the rail's
          // own list from scrolling underneath it.
          let latch = { accumulated: 0, fired: false, lastAt: -Infinity, lastDelta: 0, lastMagnitude: 0 }
          const onWheel = event => {
            if (!visibleRef.current || event.defaultPrevented) return
            // A modified wheel belongs to someone else: trackpad pinch arrives
            // as ctrl+wheel, and other plugins or the host may bind Alt/Shift/
            // Cmd+wheel. Only a plain wheel over the rail is ours.
            if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
            const rail = bound.rail
            if (rail === null) return
            if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
            const rect = rail.getBoundingClientRect()
            const pad = 8
            if (event.clientX < rect.left - pad || event.clientX > rect.right + pad) return
            if (event.clientY < rect.top - BUTTON_PX - pad || event.clientY > rect.bottom + BUTTON_PX + pad) return
            event.preventDefault()
            // Line- and page-mode wheels report counts, not pixels.
            const unit = event.deltaMode === 1 ? 16
              : event.deltaMode === 2 ? (bound.scroller === null ? 800 : bound.scroller.clientHeight)
                : 1
            // performance.now() keeps one clock: event.timeStamp is not on the
            // same timeline in every browser.
            const step = wheelStep(latch, event.deltaY * unit, performance.now())
            latch = step.next
            if (step.direction !== 0) go(!prefersReducedMotion(), step.direction)
          }
          tick()
          const interval = window.setInterval(tick, SYNC_MS)
          const onVisible = () => { if (!document.hidden) tick() }
          window.addEventListener('resize', schedule)
          window.addEventListener('wheel', onWheel, { passive: false })
          document.addEventListener('visibilitychange', onVisible)
          return () => {
            cancelled = true
            if (frame !== 0) window.cancelAnimationFrame(frame)
            window.clearInterval(interval)
            window.removeEventListener('resize', schedule)
            window.removeEventListener('wheel', onWheel)
            document.removeEventListener('visibilitychange', onVisible)
            if (observer !== null) observer.disconnect()
            if (bound.scroller !== null) bound.scroller.removeEventListener('scroll', schedule)
          }
        }, [])
        if (layout === null) return null
        const smooth = !prefersReducedMotion()
        const upLabel = !layout.canUp ? t('noPrev') : layout.upLoad ? t('load') : t('prev')
        const downLabel = !layout.canDown ? t('noNext') : layout.downBottom ? t('bottom') : t('next')
        return h(React.Fragment, null,
          STYLE_ELEMENT,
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
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'dsh-better-conversation-turn-jump: dictionaries')
        const t = ctx.locale.bind(NS)
        const Controls = createControls(t, ctx)
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-better-conversation-turn-jump',
          order: 50,
          label: () => t('label'),
        }, Controls))
      },
    }
  },
})
