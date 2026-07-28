import { LANE, radiusFor, type CocktailMerger } from '@/games/cocktail-merger/logic'
import { drawCocktail } from '@/games/cocktail-merger/template/cocktail-drawing'
import { COCKTAIL_THEME } from '@/games/cocktail-merger/template/cocktail-theme'

type Viewport = {
  width: number
  height: number
  centerX: number
  farY: number
  nearY: number
  farHalf: number
  nearHalf: number
}

type Particle = {
  kind: 'spark' | 'ring'
  x: number
  y: number
  vx: number
  vy: number
  life: number
  size: number
  color: string
}

type ScoreLabel = {
  x: number
  y: number
  text: string
  life: number
}

type Effects = {
  seenEvent: number
  previousTime: number
  particles: Particle[]
  labels: ScoreLabel[]
  flash: number
  shake: number
}

const effectsByContext = new WeakMap<CanvasRenderingContext2D, Effects>()

export function drawCocktailMerger(
  context: CanvasRenderingContext2D,
  game: CocktailMerger,
  width: number,
  height: number,
  dragging: boolean,
) {
  const view = viewport(width, height)
  const effects = updateEffects(context, game)
  context.clearRect(0, 0, width, height)
  context.save()
  if (effects.shake > 0.08) {
    context.translate(
      (Math.random() - 0.5) * effects.shake,
      (Math.random() - 0.5) * effects.shake * 0.65,
    )
  }
  drawBackground(context, view)
  drawLane(context, view)
  drawGuide(context, view, game, dragging)

  const sorted = game.cocktails.toSorted((first, second) => second.y - first.y)
  for (const cocktail of sorted) {
    const point = project(view, cocktail.x, cocktail.y)
    drawCocktail(context, point.x, point.y, cocktail.radius * point.scale, cocktail.tier)
  }
  drawParticles(context, view, effects)
  drawDragHint(context, view, game, dragging)

  if (game.ready && !game.gameOver) {
    const launcher = project(view, game.launcherX, LANE.launchY)
    drawCocktail(
      context,
      launcher.x,
      launcher.y,
      radiusFor(game.currentTier) * launcher.scale,
      game.currentTier,
    )
  }
  context.restore()

  if (effects.flash > 0.01) {
    const flash = context.createRadialGradient(
      width * 0.5,
      height * 0.32,
      0,
      width * 0.5,
      height * 0.32,
      Math.max(width, height) * 0.72,
    )
    flash.addColorStop(0, 'rgba(255,255,225,.98)')
    flash.addColorStop(0.35, 'rgba(255,244,150,.52)')
    flash.addColorStop(1, 'rgba(255,255,255,0)')
    context.globalAlpha = effects.flash
    context.fillStyle = flash
    context.fillRect(0, 0, width, height)
    context.globalAlpha = 1
  }
}

export function screenToLaneX(screenX: number, width: number, height: number) {
  const view = viewport(width, height)
  const point = project(view, 0, LANE.launchY)
  return ((screenX - view.centerX) / point.halfWidth) * LANE.halfWidth
}

function viewport(width: number, height: number): Viewport {
  return {
    width,
    height,
    centerX: width / 2,
    farY: height * 0.31,
    nearY: height * 0.825,
    farHalf: width * 0.385,
    nearHalf: width * 0.515,
  }
}

function project(view: Viewport, x: number, y: number) {
  const progress = Math.max(0, Math.min(1, y / LANE.length)) ** 1.04
  const halfWidth = mix(view.nearHalf, view.farHalf, progress)
  return {
    x: view.centerX + (x / LANE.halfWidth) * halfWidth,
    y: mix(view.nearY, view.farY, progress),
    scale: mix(1.08, 0.86, progress),
    halfWidth,
  }
}

function drawBackground(context: CanvasRenderingContext2D, view: Viewport) {
  const sky = context.createLinearGradient(0, 0, 0, view.height)
  sky.addColorStop(0, '#91d8df')
  sky.addColorStop(0.3, '#f8e7bd')
  sky.addColorStop(1, '#f5c778')
  context.fillStyle = sky
  context.fillRect(0, 0, view.width, view.height)

  context.fillStyle = 'rgba(255,248,218,.72)'
  context.fillRect(view.width * 0.12, view.farY - 32, view.width * 0.76, 116)
  context.strokeStyle = 'rgba(117,74,35,.42)'
  context.lineWidth = 3
  context.strokeRect(view.width * 0.12, view.farY - 32, view.width * 0.76, 116)

  const posts = context.createLinearGradient(0, 0, view.width, 0)
  posts.addColorStop(0, '#6e3d22')
  posts.addColorStop(0.5, '#b66e35')
  posts.addColorStop(1, '#6f3d20')
  context.fillStyle = posts
  context.fillRect(view.width * 0.09, view.farY - 68, view.width * 0.045, 190)
  context.fillRect(view.width * 0.865, view.farY - 68, view.width * 0.045, 190)

  const roof = context.createLinearGradient(0, 0, 0, view.farY)
  roof.addColorStop(0, '#8a431f')
  roof.addColorStop(1, '#c67b35')
  context.fillStyle = roof
  context.beginPath()
  context.moveTo(0, 0)
  context.lineTo(view.width, 0)
  context.lineTo(view.width, view.farY - 36)
  for (let x = view.width; x >= 0; x -= 18) {
    context.lineTo(x - 9, view.farY - 27 - ((x / 18) % 3) * 7)
    context.lineTo(x - 18, view.farY - 44)
  }
  context.closePath()
  context.fill()

  context.fillStyle = '#26743a'
  context.globalAlpha = 0.32
  for (const side of [-1, 1]) {
    context.save()
    context.translate(side < 0 ? 18 : view.width - 18, view.farY + 24)
    context.rotate(side * 0.55)
    context.beginPath()
    context.ellipse(0, 0, 18, 70, 0, 0, Math.PI * 2)
    context.fill()
    context.restore()
  }
  context.globalAlpha = 1
  drawOrderCard(context, view, view.width * 0.38, view.farY - 13, "TODAY'S", 'SPECIAL')
  drawOrderCard(context, view, view.width * 0.6, view.farY - 8, 'MERGE', 'MENU')
}

function drawOrderCard(
  context: CanvasRenderingContext2D,
  view: Viewport,
  centerX: number,
  topY: number,
  title: string,
  subtitle: string,
) {
  const width = view.width * 0.21
  context.save()
  context.translate(centerX - width / 2, topY)
  context.rotate((centerX < view.width / 2 ? -1 : 1) * 0.025)
  context.fillStyle = 'rgba(255,255,248,.88)'
  context.strokeStyle = 'rgba(125,76,46,.38)'
  context.lineWidth = 2
  context.fillRect(0, 0, width, 72)
  context.strokeRect(0, 0, width, 72)
  context.fillStyle = '#9a2f36'
  context.font = `800 ${Math.max(8, view.width * 0.019)}px system-ui`
  context.textAlign = 'center'
  context.fillText(title, width / 2, 17)
  context.fillStyle = '#6f5a48'
  context.font = `700 ${Math.max(7, view.width * 0.015)}px system-ui`
  context.fillText(subtitle, width / 2, 31)
  context.restore()
}

function lanePath(context: CanvasRenderingContext2D, view: Viewport, extra = 0) {
  const nearLeft = project(view, -LANE.halfWidth - extra, 0)
  const nearRight = project(view, LANE.halfWidth + extra, 0)
  const farRight = project(view, LANE.halfWidth + extra, LANE.length)
  const farLeft = project(view, -LANE.halfWidth - extra, LANE.length)
  context.beginPath()
  context.moveTo(nearLeft.x, nearLeft.y)
  context.lineTo(nearRight.x, nearRight.y)
  context.lineTo(farRight.x, farRight.y)
  context.lineTo(farLeft.x, farLeft.y)
  context.closePath()
}

function drawLane(context: CanvasRenderingContext2D, view: Viewport) {
  lanePath(context, view, 27)
  const rails = context.createLinearGradient(0, view.farY, 0, view.nearY)
  rails.addColorStop(0, '#80451f')
  rails.addColorStop(0.55, '#b46831')
  rails.addColorStop(1, '#6f381e')
  context.fillStyle = rails
  context.fill()

  lanePath(context, view)
  const wood = context.createLinearGradient(0, view.farY, 0, view.nearY)
  wood.addColorStop(0, '#e9b760')
  wood.addColorStop(0.5, '#f4c873')
  wood.addColorStop(1, '#e7a95c')
  context.fillStyle = wood
  context.fill()

  context.save()
  lanePath(context, view)
  context.clip()
  for (let index = -4; index <= 4; index += 1) {
    const x = (LANE.halfWidth * index) / 4.8
    const near = project(view, x, 0)
    const far = project(view, x, LANE.length)
    context.strokeStyle = 'rgba(129,78,35,.15)'
    context.lineWidth = 1
    context.beginPath()
    context.moveTo(near.x, near.y)
    context.lineTo(far.x, far.y)
    context.stroke()
  }

  for (let row = 0; row < 14; row += 1) {
    const point = project(view, 0, 70 + row * 68)
    for (let mark = 0; mark < 3; mark += 1) {
      const x =
        view.centerX +
        (Math.sin(row * 3.7 + mark * 2.1) * 0.46 + (mark - 1) * 0.32) * point.halfWidth * 0.72
      const length = 18 + ((row + mark * 7) % 26)
      context.strokeStyle = 'rgba(132,78,31,.10)'
      context.lineWidth = Math.max(0.7, point.scale * 1.4)
      context.beginPath()
      context.moveTo(x - length * point.scale, point.y + mark * 4)
      context.quadraticCurveTo(x, point.y - 3, x + length * point.scale, point.y + 1)
      context.stroke()
    }
  }
  context.restore()

  const left = project(view, -LANE.halfWidth + 18, 205)
  const right = project(view, LANE.halfWidth - 18, 205)
  context.save()
  context.setLineDash([12, 12])
  context.strokeStyle = 'rgba(255,255,255,.9)'
  context.lineWidth = 4
  context.beginPath()
  context.moveTo(left.x, left.y)
  context.lineTo(right.x, right.y)
  context.stroke()
  context.restore()
}

function updateEffects(context: CanvasRenderingContext2D, game: CocktailMerger) {
  const now = performance.now()
  const effects = effectsByContext.get(context) ?? {
    seenEvent: 0,
    previousTime: now,
    particles: [],
    labels: [],
    flash: 0,
    shake: 0,
  }
  const dt = Math.min(0.05, (now - effects.previousTime) / 1_000)
  effects.previousTime = now

  for (const event of game.mergeEvents) {
    if (event.id <= effects.seenEvent) continue
    effects.seenEvent = event.id
    const cocktail = COCKTAIL_THEME[event.tier]
    const colors = [cocktail.color, cocktail.accent, '#fff4ae', '#ffffff']
    for (let index = 0; index < 28; index += 1) {
      const angle = (Math.PI * 2 * index) / 28 + Math.random() * 0.28
      const speed = 70 + Math.random() * 155
      effects.particles.push({
        kind: 'spark',
        x: event.x,
        y: event.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.62 + Math.random() * 0.3,
        size: 3.5 + Math.random() * 5.5,
        color: colors[index % colors.length],
      })
    }
    effects.particles.push({
      kind: 'ring',
      x: event.x,
      y: event.y,
      vx: 0,
      vy: 0,
      life: 0.52,
      size: 18,
      color: '#fff7b8',
    })
    effects.labels.push({
      x: event.x,
      y: event.y,
      text: `+${event.points}`,
      life: 1,
    })
    effects.flash = Math.min(0.42, effects.flash + 0.19 + event.tier * 0.012)
    effects.shake = Math.min(13, effects.shake + 5.5 + event.tier * 0.55)
  }
  for (const particle of effects.particles) {
    particle.x += particle.vx * dt
    particle.y += particle.vy * dt
    particle.vx *= Math.exp(-2.8 * dt)
    particle.vy *= Math.exp(-2.8 * dt)
    particle.life -= dt
  }
  effects.particles = effects.particles.filter((particle) => particle.life > 0)
  for (const label of effects.labels) {
    label.y += 43 * dt
    label.life -= dt
  }
  effects.labels = effects.labels.filter((label) => label.life > 0)
  effects.flash *= Math.exp(-8.5 * dt)
  effects.shake *= Math.exp(-13 * dt)
  effectsByContext.set(context, effects)
  return effects
}

function drawParticles(context: CanvasRenderingContext2D, view: Viewport, effects: Effects) {
  for (const particle of effects.particles) {
    const point = project(view, particle.x, particle.y)
    context.globalAlpha = Math.min(1, particle.life / 0.7)
    if (particle.kind === 'ring') {
      context.strokeStyle = particle.color
      context.lineWidth = Math.max(2, 6 * particle.life * point.scale)
      context.beginPath()
      context.arc(
        point.x,
        point.y,
        (particle.size + (0.52 - particle.life) * 88) * point.scale,
        0,
        Math.PI * 2,
      )
      context.stroke()
    } else {
      context.fillStyle = particle.color
      context.beginPath()
      context.arc(point.x, point.y, particle.size * point.scale, 0, Math.PI * 2)
      context.fill()
    }
  }
  for (const label of effects.labels) {
    const point = project(view, label.x, label.y)
    context.globalAlpha = label.life
    context.font = `950 ${Math.max(18, 29 * point.scale)}px system-ui`
    context.textAlign = 'center'
    context.lineWidth = 7
    context.strokeStyle = 'rgba(64,39,20,.52)'
    context.strokeText(label.text, point.x, point.y - 40 * point.scale)
    context.fillStyle = '#fff59d'
    context.fillText(label.text, point.x, point.y - 40 * point.scale)
  }
  context.globalAlpha = 1
}

function drawDragHint(
  context: CanvasRenderingContext2D,
  view: Viewport,
  game: CocktailMerger,
  dragging: boolean,
) {
  if (!game.ready || dragging || game.gameOver) return
  const launcher = project(view, game.launcherX, LANE.launchY)
  const y = launcher.y - 56
  context.beginPath()
  context.roundRect(view.centerX - 105, y - 15, 210, 30, 15)
  context.fillStyle = 'rgba(72,45,24,.62)'
  context.fill()
  context.fillStyle = '#fffbe9'
  context.font = '800 12px system-ui'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText('SLIDE  •  RELEASE  •  MERGE!', view.centerX, y)
}

function drawGuide(
  context: CanvasRenderingContext2D,
  view: Viewport,
  game: CocktailMerger,
  dragging: boolean,
) {
  if (!game.ready || game.gameOver) return
  const start = project(view, game.launcherX, LANE.launchY + 18)
  const end = project(view, game.launcherX, LANE.endStopY - 78)
  context.strokeStyle = dragging ? 'rgba(255,255,255,.98)' : 'rgba(255,255,255,.68)'
  context.lineWidth = dragging ? 4 : 3
  context.beginPath()
  context.moveTo(start.x, start.y - 10)
  context.lineTo(end.x, end.y + 8)
  context.stroke()
}

function mix(from: number, to: number, progress: number) {
  return from + (to - from) * progress
}
