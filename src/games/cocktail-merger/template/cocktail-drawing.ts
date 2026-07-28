import { COCKTAIL_THEME } from '@/games/cocktail-merger/template/cocktail-theme'

type Drink = (typeof COCKTAIL_THEME)[number]

export function drawCocktail(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  tier: number,
) {
  const drink = COCKTAIL_THEME[tier]
  const scale = (radius / 33) * 0.88
  context.save()
  context.translate(x, y)
  context.fillStyle = 'rgba(71,41,18,.24)'
  context.beginPath()
  context.ellipse(3 * scale, 27 * scale, 25 * scale, 8.5 * scale, 0, 0, Math.PI * 2)
  context.fill()
  context.scale(scale, scale)
  context.shadowColor = 'rgba(54,30,13,.24)'
  context.shadowBlur = 7
  context.shadowOffsetY = 4
  drawGlass(context, drink)
  drawGarnish(context, drink.garnish)
  context.shadowColor = 'transparent'
  context.globalAlpha = 0.62
  context.strokeStyle = 'rgba(255,255,255,.95)'
  context.lineWidth = 2.2
  context.lineCap = 'round'
  context.beginPath()
  context.moveTo(-11, -21)
  context.quadraticCurveTo(-17, -4, -10, 13)
  context.stroke()
  context.restore()
}

function glassPath(context: CanvasRenderingContext2D, shape: Drink['shape']) {
  context.beginPath()
  if (shape === 'jar' || shape === 'pitcher') {
    context.moveTo(-18, -27)
    context.lineTo(-24, -16)
    context.quadraticCurveTo(-25, 14, -15, 24)
    context.quadraticCurveTo(0, 29, 15, 24)
    context.quadraticCurveTo(23, 13, 21, -18)
    context.lineTo(14, -27)
  } else if (shape === 'rocks') {
    context.moveTo(-25, -18)
    context.lineTo(-19, 20)
    context.quadraticCurveTo(0, 27, 19, 20)
    context.lineTo(25, -18)
  } else if (shape === 'coupe') {
    context.moveTo(-27, -22)
    context.quadraticCurveTo(-22, 7, 0, 12)
    context.quadraticCurveTo(22, 7, 27, -22)
  } else if (shape === 'goblet') {
    context.moveTo(-24, -27)
    context.quadraticCurveTo(-23, 10, 0, 16)
    context.quadraticCurveTo(23, 10, 24, -27)
  } else if (shape === 'highball') {
    context.moveTo(-18, -31)
    context.lineTo(-15, 23)
    context.quadraticCurveTo(0, 28, 15, 23)
    context.lineTo(18, -31)
  } else if (shape === 'flute') {
    context.moveTo(-14, -31)
    context.quadraticCurveTo(-13, 8, 0, 14)
    context.quadraticCurveTo(13, 8, 14, -31)
  } else {
    context.moveTo(-21, -23)
    context.quadraticCurveTo(-19, 12, -14, 22)
    context.quadraticCurveTo(0, 28, 14, 22)
    context.quadraticCurveTo(19, 12, 21, -23)
  }
  context.closePath()
}

function drawGlass(context: CanvasRenderingContext2D, drink: Drink) {
  const liquidTop = drink.shape === 'highball' ? -20 : drink.shape === 'flute' ? -18 : -13
  context.save()
  glassPath(context, drink.shape)
  context.clip()
  const liquid = context.createLinearGradient(0, liquidTop, 0, 26)
  liquid.addColorStop(0, drink.color)
  liquid.addColorStop(1, drink.accent)
  context.fillStyle = liquid
  context.fillRect(-32, liquidTop, 64, 60)
  context.fillStyle = 'rgba(255,255,255,.18)'
  context.fillRect(-18, liquidTop + 3, 6, 45)
  context.restore()
  glassPath(context, drink.shape)
  context.fillStyle = 'rgba(222,249,255,.16)'
  context.fill()
  context.strokeStyle = 'rgba(78,155,184,.95)'
  context.lineWidth = 3.4
  context.stroke()

  if (drink.shape === 'coupe' || drink.shape === 'goblet' || drink.shape === 'flute') {
    const stemTop = drink.shape === 'coupe' ? 12 : drink.shape === 'goblet' ? 16 : 14
    context.beginPath()
    context.moveTo(0, stemTop)
    context.lineTo(0, 30)
    context.moveTo(-12, 31)
    context.quadraticCurveTo(0, 27, 12, 31)
    context.stroke()
  }
  if (drink.shape === 'jar' || drink.shape === 'pitcher') {
    context.lineWidth = drink.shape === 'pitcher' ? 4 : 3
    context.beginPath()
    context.arc(22, 0, drink.shape === 'pitcher' ? 15 : 11, -Math.PI / 2, Math.PI / 2)
    context.stroke()
  }
}

function drawGarnish(context: CanvasRenderingContext2D, garnish: Drink['garnish']) {
  if (garnish === 'straw') {
    context.strokeStyle = '#70402b'
    context.lineWidth = 4
    context.lineCap = 'round'
    context.beginPath()
    context.moveTo(5, -18)
    context.lineTo(12, -39)
    context.stroke()
  } else if (garnish === 'lemon' || garnish === 'orange') {
    context.fillStyle = garnish === 'lemon' ? '#f7db41' : '#ff9e2f'
    context.strokeStyle = '#f4f0b5'
    context.lineWidth = 2
    context.beginPath()
    context.arc(16, -24, 9, 0, Math.PI * 2)
    context.fill()
    context.stroke()
    context.strokeStyle = 'rgba(255,255,255,.72)'
    context.lineWidth = 1
    context.beginPath()
    context.moveTo(16, -24)
    context.lineTo(22, -29)
    context.moveTo(16, -24)
    context.lineTo(9, -22)
    context.stroke()
  } else if (garnish === 'mint') {
    context.fillStyle = '#2fb54c'
    for (let index = 0; index < 3; index += 1) {
      context.save()
      context.translate(5 + index * 7, -28 - (index % 2) * 4)
      context.rotate(-0.6 + index * 0.5)
      context.beginPath()
      context.ellipse(0, 0, 5, 10, 0, 0, Math.PI * 2)
      context.fill()
      context.restore()
    }
  } else {
    context.fillStyle = '#d92e4f'
    context.beginPath()
    context.arc(8, -29, 6, 0, Math.PI * 2)
    context.arc(16, -26, 5, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#43a845'
    context.beginPath()
    context.ellipse(12, -35, 4, 8, -0.6, 0, Math.PI * 2)
    context.fill()
  }
}
