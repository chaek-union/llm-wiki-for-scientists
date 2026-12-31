/*
 * C++로 그린 입체 그림을 conceptAnimation에 잇는다. player.js 뒤에 읽는다.
 *
 * 장면마다 WebAssembly 파일 하나가 이 브라우저 안에서 그 시각의 입체 그림을 계산한다. 이 파일은 그 그림을 화면에 놓고,
 * 장면의 words(pen, time, view, k, at, P)가 글자를 얹는다. at은 C++가 넘기는 표(글자 자리와 셈 결과)다.
 * 느린 기기에서는 움직이는 동안 해상도를 낮추고, 멈추면 다시 또렷하게 그린다.
 */
window.solidAnimation = async ({ wasm, picture, describe, sizes, words, caption, setup, ...rest }) => {
  const { mix } = motion

  /** 장면이 함께 쓰는 글자 도구. 글자 둘레에 바탕색 테두리를 둘러 그림 위에서도 읽히게 한다 */
  const kit = (pen, view) => ({
    say(text, x, y, alpha = 1, { size = 13, weight = 600, align = 'center', color = '#223236', halo = 4 } = {}) {
      if (alpha <= 0.004) return
      pen.save()
      pen.globalAlpha *= Math.min(1, alpha)
      pen.font = `${weight} ${size}px ${view.font}`
      pen.textAlign = align
      pen.textBaseline = 'alphabetic'
      pen.lineJoin = 'round'
      if (halo) {
        pen.lineWidth = halo
        pen.strokeStyle = 'rgba(233,238,238,.92)'
        pen.strokeText(text, x, y)
      }
      pen.fillStyle = color
      pen.fillText(text, x, y)
      pen.restore()
    },
    /** 기운 종이 위에 그린다. C++의 write()가 at[i..i+5]에 적은 자리와 두 방향을 쓴다 */
    on(at, i, draw) {
      pen.save()
      pen.transform(at[i + 2], at[i + 3], at[i + 4], at[i + 5], at[i], at[i + 1])
      draw(pen)
      pen.restore()
    },
    /** 번호표의 숫자. C++의 badge()가 at[900]부터 적는다 */
    badges(at, alpha = () => 1) {
      for (let i = 900; at[i + 3] > 0; i += 4) if (at[i + 2] > 5) this.say(String(at[i + 3]), at[i], at[i + 1] + 0.48 * at[i + 2], alpha(at[i], at[i + 1]), { size: 1.4 * at[i + 2], color: '#fff', halo: 0 })
    },
  })

  try {
    const file = await fetch(wasm)
    const { instance } = await WebAssembly.instantiate(await file.arrayBuffer(), { env: Math })
    const cpp = instance.exports
    cpp.init()
    const at = new Float32Array(cpp.memory.buffer, cpp.info(), 1024)
    const sheet = document.createElement('canvas')
    const sheetPen = sheet.getContext('2d')
    let P
    let quality = 1
    let cost = 0
    let sharpen = 0
    let last = -1
    function solid(pen, time, view, full) {
      const most = Math.min(pen.canvas.width / P.W, view.narrow ? 2.3 : 2.2)
      const scale = Math.max(Math.min(1, most), most * (full ? 1 : quality))
      const [w, h] = [Math.round(P.W * scale), Math.round(P.H * scale)]
      const from = performance.now()
      cpp.frame(time, w, h, scale, view.narrow ? 1 : 0)
      if (sheet.width !== w || sheet.height !== h) Object.assign(sheet, { width: w, height: h })
      sheetPen.putImageData(new ImageData(new Uint8ClampedArray(cpp.memory.buffer, cpp.pixels(), 4 * w * h), w, h), 0, 0)
      if (!full) {
        cost = mix(cost, performance.now() - from, 0.2)
        if (cost > 22 && quality > 0.45) [quality, cost] = [quality * 0.85, 13]
      }
      pen.globalAlpha = 1
      pen.imageSmoothingQuality = 'high'
      pen.drawImage(sheet, 0, 0, P.W, P.H)
      pen.save()
      words(pen, time, view, kit(pen, view), at, P)
      pen.restore()
    }
    conceptAnimation({
      ...rest,
      size: ({ narrow }) => sizes[narrow ? 1 : 0],
      setup(view) {
        const [W, H] = sizes[view.narrow ? 1 : 0]
        P = { W, H, narrow: view.narrow, ...(setup ? setup(view) : {}) }
      },
      paint(pen, time, view) {
        solid(pen, time, view, Math.abs(time - last) > 0.2 || time === last)
        last = time
        clearTimeout(sharpen)
        if (quality < 1) sharpen = setTimeout(() => solid(pen, time, view, true), 250)
      },
      caption: (time, view) => caption(time, view, at),
    })
  } catch (error) {
    // WebAssembly를 쓸 수 없는 화면에서는 완성 그림을 보여 준다
    console.warn(error)
    document.body.style.margin = 0
    document.body.innerHTML = `<img src="${picture}" alt="${describe}" style="display:block;width:100%">`
  }
}
