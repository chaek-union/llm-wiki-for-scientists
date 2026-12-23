# 개념 애니메이션

본문의 개념을 움직이는 그림으로 설명한다. 그림은 브라우저가 코드로 그리므로 영상 파일이 없다.

| 파일 | 하는 일 |
|---|---|
| `player.js` | 재생, 시간 막대, 언어, 높이 맞춤을 맡는 공용 코드 |
| `<장면>.html` | 장면 하나의 그림과 설명 문구 |
| `<장면>.png` | 장면의 완성 그림. PDF와 자바스크립트가 없는 화면에 쓴다 |

## 장면을 더하는 방법

1. `unlinked-notes.html`을 복사해 새 장면을 만든다. `conceptAnimation({...})`에 넘기는 값의 뜻은 `player.js` 첫머리에 있다.
2. 화면 글자와 설명은 `L(한국어, 영어)`로 함께 적는다. 좁은 화면의 배치는 `view.narrow`로 나눈다.
3. 완성 그림을 같은 이름의 PNG로 저장한다.
4. 본문에서 설명하는 문단 바로 뒤에 아래 블록을 넣는다. 안쪽 그림의 위아래 빈 줄은 PDF 변환에 필요하므로 지우지 않는다.

```html
<iframe src="../assets/animations/장면.html" title="장면 설명" loading="lazy" style="display:block;width:100%;height:480px;margin:1.5em 0 1em;border:0">

![장면 설명](../assets/animations/장면.png)

</iframe>
```

한 장에 여러 개를 넣어도 된다. 각 애니메이션은 화면에 들어올 때 따로 한 번 재생된다.
