import { RotateCcw, Star } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'

import { aim, createGame, shoot, step, type CocktailMerger } from '@/games/cocktail-merger/logic'
import {
  drawCocktailMerger,
  screenToLaneX,
} from '@/games/cocktail-merger/template/cocktail-merger-canvas'
import { COCKTAIL_THEME } from '@/games/cocktail-merger/template/cocktail-theme'

export default function CocktailMergerTemplate() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef(0)
  const gameRef = useRef(createGame())
  const draggingRef = useRef(false)
  const [game, setGame] = useState(gameRef.current)

  const publish = useCallback((next: CocktailMerger) => {
    gameRef.current = next
    setGame(next)
  }, [])

  const reset = useCallback(() => publish(createGame()), [publish])

  useEffect(() => {
    let previous = performance.now()
    const render = (now: number) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      const pixelWidth = Math.round(rect.width * ratio)
      const pixelHeight = Math.round(rect.height * ratio)
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }
      const context = canvas.getContext('2d')
      if (context) {
        context.setTransform(ratio, 0, 0, ratio, 0, 0)
        const next = step(gameRef.current, (now - previous) / 1_000)
        gameRef.current = next
        drawCocktailMerger(context, next, rect.width, rect.height, draggingRef.current)
        if (
          next.score !== game.score ||
          next.ready !== game.ready ||
          next.gameOver !== game.gameOver ||
          next.currentTier !== game.currentTier
        ) {
          setGame(next)
        }
      }
      previous = now
      frameRef.current = requestAnimationFrame(render)
    }
    frameRef.current = requestAnimationFrame(render)
    return () => cancelAnimationFrame(frameRef.current)
  }, [game.currentTier, game.gameOver, game.ready, game.score])

  const aimFromPointer = useCallback((clientX: number) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    gameRef.current = aim(
      gameRef.current,
      screenToLaneX(clientX - rect.left, rect.width, rect.height),
    )
  }, [])

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (!gameRef.current.ready || gameRef.current.gameOver) return
      draggingRef.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      aimFromPointer(event.clientX)
    },
    [aimFromPointer],
  )

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (draggingRef.current) aimFromPointer(event.clientX)
    },
    [aimFromPointer],
  )

  const handlePointerUp = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (!draggingRef.current) return
      aimFromPointer(event.clientX)
      draggingRef.current = false
      publish(shoot(gameRef.current))
    },
    [aimFromPointer, publish],
  )

  const handlePointerCancel = useCallback(() => {
    draggingRef.current = false
  }, [])

  return (
    <section className="fixed inset-0 z-50 touch-none overflow-hidden bg-[#f5c778] select-none">
      <canvas
        ref={canvasRef}
        className="size-full cursor-grab touch-none active:cursor-grabbing"
        aria-label="Drag the cocktail left or right and release to shoot it down the lane."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      />

      <div className="pointer-events-none absolute top-3 left-3 flex h-14 min-w-28 items-center gap-2 rounded-full border-2 border-[#3e843d]/80 bg-[#fffcef]/95 px-3 text-2xl font-black text-[#392617] shadow-lg">
        <span className="grid size-10 place-items-center rounded-full border-2 border-[#e58c18] bg-[#ffc934]">
          <Star className="size-5 fill-[#fff69e] text-[#b2670a]" />
        </span>
        {game.score}
      </div>

      <button
        type="button"
        onClick={reset}
        className="absolute top-3 left-1/2 grid size-14 -translate-x-1/2 place-items-center rounded-full border-2 border-[#3e843d]/80 bg-[#fffcef]/95 text-[#26743a] shadow-lg transition active:scale-90"
        aria-label="Start a new game"
      >
        <RotateCcw className="size-7" strokeWidth={3} />
      </button>

      <div className="pointer-events-none absolute top-3 right-3 grid min-h-24 w-24 place-items-center rounded-2xl border-2 border-[#3e843d]/80 bg-[#fffcef]/95 p-2 text-center text-[#392617] shadow-lg">
        <div>
          <div className="text-[11px] font-black tracking-widest text-[#26743a] uppercase">
            Next
          </div>
          <div className="text-4xl leading-none">{COCKTAIL_THEME[game.nextTier].emoji}</div>
          <div className="mt-1 truncate text-[10px] font-extrabold">
            {COCKTAIL_THEME[game.nextTier].name}
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute right-2 bottom-2 left-2 flex min-h-12 items-center justify-center gap-0.5 rounded-full border-2 border-[#3e843d]/80 bg-[#fffcef]/95 px-2 shadow-lg">
        {COCKTAIL_THEME.map((cocktail, tier) => (
          <span
            key={cocktail.name}
            className={`text-[clamp(18px,5.2vw,26px)] leading-none transition ${
              tier <= game.bestTier ? 'opacity-100' : 'opacity-40 grayscale'
            } ${tier === game.bestTier ? '-translate-y-0.5 scale-110' : ''}`}
          >
            {cocktail.emoji}
          </span>
        ))}
      </div>

      {game.gameOver && (
        <div className="absolute top-1/2 left-1/2 w-[min(20rem,calc(100%-2rem))] -translate-1/2 rounded-2xl border-[3px] border-[#3e843d]/90 bg-[#fffcef]/95 p-5 text-center text-[#392617] shadow-2xl">
          <strong className="block text-2xl">Lane full</strong>
          <span>Final score: {game.score}</span>
          <button
            type="button"
            onClick={reset}
            className="mt-4 rounded-full bg-[#26743a] px-5 py-2 font-bold text-white"
          >
            Play again
          </button>
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 hidden items-center justify-center bg-linear-to-b from-[#fcd689]/98 to-[#f5c36a]/98 p-6 text-center text-[#392617] landscape:flex">
        <div className="max-w-70 rounded-3xl border-2 border-[#3e843d]/80 bg-[#fffcef]/95 p-5 font-black shadow-xl">
          <span className="mb-2 block text-5xl">📱</span>
          Portrait mode only
          <small className="mt-2 block text-xs text-[#392617]/70">
            This game is framed for vertical play.
          </small>
        </div>
      </div>
    </section>
  )
}
