/*
 * 교과서 개념 애니메이션의 공용 재생기.
 *
 * 장면 HTML은 이 파일을 읽은 뒤 conceptAnimation(scene)을 한 번 부른다.
 *   scene.seconds            길이(초)
 *   scene.size(view)         [너비, 높이] viewBox 크기
 *   scene.draw(time, view)   그 시각의 SVG 마크업. Infinity면 완성 그림
 *   scene.caption(time, view) 그 시각의 설명 한두 문장
 *   scene.note(view)         그림 아래의 작은 출처나 주의 문구
 *   scene.alt(view)          화면 낭독기용 설명
 * view = { lang: 'ko' | 'en', narrow: boolean, L(ko, en), width(text, size, weight) }
 *
 * 그림이 화면에 들어오면 한 번 재생하고 완성 그림에서 멈춘다.
 */
(() => {
  const NARROW = 520 // px. 이보다 좁으면 장면이 좁은 배치를 쓴다
  const FONT = "PyeojinGothic, Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif"
  const WORDS = {
    pause: ['일시정지', 'Pause'],
    play: ['재생', 'Play'],
    again: ['다시 보기', 'Replay'],
    time: ['애니메이션 시간', 'Animation time'],
  }
  const CSS = `
    @font-face { font-family: PyeojinGothic; src: url('/fonts/PyeojinGothic-Regular.woff2') format('woff2'); font-weight: 400; }
    @font-face { font-family: PyeojinGothic; src: url('/fonts/PyeojinGothic-SemiBold.woff2') format('woff2'); font-weight: 600; }
    html, body { margin: 0; background: #fff; overflow: hidden; }
    body { font-family: ${FONT}; color: #333; }
    figure { margin: 0; padding: 4px 0; }
    svg { display: block; width: 100%; height: auto; }
    .caption { margin: 12px 0 8px; font-size: 15px; line-height: 1.5; word-break: keep-all; }
    .controls { display: flex; align-items: center; gap: 12px; }
    button { flex: none; min-width: 5em; min-height: 32px; padding: 0; border: 0; background: none; font: inherit; font-size: 14px;
      text-align: left; color: #2d6a6a; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
    input { flex: 1; min-width: 0; height: 24px; margin: 0; accent-color: #2d6a6a; cursor: pointer; }
    button:focus-visible, input:focus-visible { outline: 2px solid #2d6a6a; outline-offset: 2px; }
    .note { margin: 6px 0 0; font-size: 13px; line-height: 1.5; color: #666; word-break: keep-all; }
  `

  /** 본문이 영어로 번역되어 있으면 영어를 쓴다. 주소의 ?lang= 값이 먼저다. */
  function language() {
    const asked = new URLSearchParams(location.search).get('lang')
    if (asked === 'ko' || asked === 'en') return asked
    try {
      const title = window.parent !== window && window.parent.document.querySelector('.book-content h1')
      if (title) return /[가-힣]/.test(title.textContent) ? 'ko' : 'en'
    } catch { /* 다른 사이트에 넣은 경우 */ }
    return 'ko'
  }

  window.conceptAnimation = (scene) => {
    const lang = language()
    const L = (ko, en) => (lang === 'en' ? en : ko)
    const word = (key) => L(...WORDS[key])
    const pen = document.createElement('canvas').getContext('2d')
    const view = {
      lang,
      L,
      narrow: false,
      width(text, size, weight = 400) {
        pen.font = `${weight} ${size}px ${FONT}`
        return pen.measureText(text).width
      },
    }

    document.documentElement.lang = lang
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }))
    document.body.innerHTML = `<figure><svg role="img" font-family="${FONT.replaceAll('"', '')}"></svg>
      <p class="caption"></p>
      <div class="controls"><button type="button"></button><input type="range" min="0" max="${scene.seconds}" step="0.1"></div>
      <p class="note"></p></figure>`
    const [figure, svg, caption, button, slider, note] = ['figure', 'svg', '.caption', 'button', 'input', '.note'].map((q) =>
      document.querySelector(q)
    )
    svg.setAttribute('aria-label', scene.alt(view))
    slider.setAttribute('aria-label', word('time'))
    note.textContent = scene.note(view)

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let time = still ? scene.seconds : 0
    let playing = !still
    let visible = false
    let frame = 0
    let last = null // 앞 프레임의 시각. iframe에서는 performance.now()와 기준이 달라 프레임 시각끼리만 뺀다

    function show() {
      const done = time >= scene.seconds
      svg.innerHTML = scene.draw(done ? Infinity : time, view)
      const text = scene.caption(done ? Infinity : time, view)
      if (caption.textContent !== text) caption.textContent = text
      slider.value = time
      slider.setAttribute('aria-valuetext', text)
      button.textContent = word(done ? 'again' : playing ? 'pause' : 'play')
    }

    function tick(now) {
      time = Math.min(scene.seconds, time + Math.min(0.1, (now - (last ?? now)) / 1000))
      last = now
      if (time >= scene.seconds) playing = false
      show()
      frame = playing ? requestAnimationFrame(tick) : 0
    }

    function update() {
      const run = playing && visible
      if (run && !frame) {
        last = null
        frame = requestAnimationFrame(tick)
      } else if (!run && frame) {
        cancelAnimationFrame(frame)
        frame = 0
      }
    }

    button.addEventListener('click', () => {
      if (time >= scene.seconds) {
        time = 0
        playing = true
      } else playing = !playing
      show()
      update()
    })
    slider.addEventListener('input', () => {
      time = Number(slider.value)
      playing = false
      update()
      show()
    })
    addEventListener('beforeprint', () => {
      svg.innerHTML = scene.draw(Infinity, view)
    })
    addEventListener('afterprint', show)

    /** 폭이 바뀌면 배치를 고르고, 본문 iframe의 높이를 내용에 맞춘다. */
    function layout() {
      view.narrow = document.documentElement.clientWidth < NARROW
      svg.setAttribute('viewBox', `0 0 ${scene.size(view).join(' ')}`)
      hold()
      show()
      fit()
    }
    /** 가장 긴 설명의 높이를 미리 비워 둔다. 설명이 바뀔 때 아래 본문이 밀리지 않는다. */
    function hold() {
      caption.style.minHeight = ''
      let height = 0
      for (let t = 0; t <= scene.seconds; t += 0.5) {
        const text = scene.caption(t, view)
        if (caption.textContent === text) continue
        caption.textContent = text
        height = Math.max(height, caption.getBoundingClientRect().height)
      }
      caption.style.minHeight = `${Math.ceil(height)}px`
    }
    function fit() {
      try {
        const host = window.frameElement
        const height = `${Math.ceil(figure.getBoundingClientRect().height)}px`
        if (host && host.style.height !== height) host.style.height = height
      } catch { /* 다른 사이트에 넣은 경우 */ }
    }

    layout()
    let width = innerWidth
    addEventListener('resize', () => {
      if (innerWidth === width) return
      width = innerWidth
      layout()
    })
    new ResizeObserver(fit).observe(figure)
    document.fonts?.ready.then(layout)
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        update()
      },
      { threshold: 0.4 }
    ).observe(svg)

    // 검사와 정지 그림 제작에서 원하는 시각을 바로 그린다.
    window.showAt = (t) => {
      playing = false
      time = Math.min(scene.seconds, t)
      update()
      show()
    }
  }

  /* 장면이 함께 쓰는 작은 도구 */
  const clamp = (v) => Math.max(0, Math.min(1, v))
  window.draw = {
    COLOR: { ink: '#1f2937', soft: '#666', dim: '#9aa0a6', edge: '#c9ced3', pale: '#f8f9fa', accent: '#2d6a6a', tint: '#d9ecec' },
    mix: (a, b, t) => a + (b - a) * t,
    /** 두 시각 사이에서 0부터 1까지 부드럽게 변하는 값 */
    phase(time, from, to) {
      const t = clamp((time - from) / (to - from))
      return t * t * (3 - 2 * t)
    },
    fade: (opacity, markup) => (opacity <= 0 ? '' : opacity >= 1 ? markup : `<g opacity="${opacity.toFixed(2)}">${markup}</g>`),
    box: (x, y, w, h, { fill = '#fff', stroke = 'none', dash = '', r = 4, line = 1 } = {}) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${line}"${dash && ` stroke-dasharray="${dash}"`}/>`,
    text: (x, y, content, { size = 10.5, fill = '#1f2937', anchor = 'start', weight = 400 } = {}) =>
      `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}">${content}</text>`,
  }
})()
